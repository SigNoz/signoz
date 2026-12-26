package implsession

import (
	"context"
	"log/slog"
	"net/http"
	"net/url"
	"slices"
	"strings"
	"time"

	"github.com/SigNoz/signoz/pkg/authn"
	"github.com/SigNoz/signoz/pkg/authz"
	"github.com/SigNoz/signoz/pkg/cache"
	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/factory"
	"github.com/SigNoz/signoz/pkg/global"
	"github.com/SigNoz/signoz/pkg/modules/authclient"
	"github.com/SigNoz/signoz/pkg/modules/authdomain"
	"github.com/SigNoz/signoz/pkg/modules/organization"
	"github.com/SigNoz/signoz/pkg/modules/session"
	"github.com/SigNoz/signoz/pkg/modules/user"
	"github.com/SigNoz/signoz/pkg/tokenizer"
	"github.com/SigNoz/signoz/pkg/types"
	"github.com/SigNoz/signoz/pkg/types/authtypes"
	"github.com/SigNoz/signoz/pkg/types/cachetypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

var (
	emptyOrgID valuer.UUID = valuer.UUID{}
)

type module struct {
	settings     factory.ScopedProviderSettings
	authNs       map[authtypes.AuthNProvider]authn.AuthN
	userSetter   user.Setter
	userGetter   user.Getter
	authDomain   authdomain.Module
	tokenizer    tokenizer.Tokenizer
	orgGetter    organization.Getter
	authz        authz.AuthZ
	authClient   authclient.Module
	cache        cache.Cache
	globalConfig global.Config
}

func NewModule(providerSettings factory.ProviderSettings, authNs map[authtypes.AuthNProvider]authn.AuthN, userSetter user.Setter, userGetter user.Getter, authDomain authdomain.Module, tokenizer tokenizer.Tokenizer, orgGetter organization.Getter, authz authz.AuthZ, authClient authclient.Module, cache cache.Cache, globalConfig global.Config) session.Module {
	return &module{
		settings:     factory.NewScopedProviderSettings(providerSettings, "github.com/SigNoz/signoz/pkg/modules/session/implsession"),
		authNs:       authNs,
		userSetter:   userSetter,
		userGetter:   userGetter,
		authDomain:   authDomain,
		tokenizer:    tokenizer,
		orgGetter:    orgGetter,
		authz:        authz,
		authClient:   authClient,
		cache:        cache,
		globalConfig: globalConfig,
	}
}

func (module *module) GetSessionContext(ctx context.Context, email valuer.Email, siteURL *url.URL) (*authtypes.SessionContext, error) {
	context := authtypes.NewSessionContext()

	orgs, err := module.orgGetter.ListByOwnedKeyRange(ctx)
	if err != nil {
		return nil, err
	}

	if len(orgs) == 0 {
		context.Exists = false
		return context, nil
	}

	var orgIDs []valuer.UUID
	for _, org := range orgs {
		orgIDs = append(orgIDs, org.ID)
	}

	users, err := module.userGetter.ListUsersByEmailAndOrgIDs(ctx, email, orgIDs)
	if err != nil {
		return nil, err
	}

	// filter out deleted users
	users = slices.DeleteFunc(users, func(user *types.User) bool { return user.ErrIfDeleted() != nil })

	// Since email is a valuer, we can be sure that it is a valid email and we can split it to get the domain name.
	name := strings.Split(email.String(), "@")[1]

	if len(users) == 0 {
		context.Exists = false

		for _, org := range orgs {
			orgContext, err := module.getOrgSessionContext(ctx, org, name, siteURL)
			if err != nil {
				// For some reason, there was an error in getting the org session context. Instead of failing the context call, we create a PasswordAuthNSupport for the org and add a warning.
				orgContext = authtypes.NewOrgSessionContext(org.ID, org.Name).AddPasswordAuthNSupport(authtypes.AuthNProviderEmailPassword).AddWarning(err)
			}

			context = context.AddOrgContext(orgContext)
		}

		return context, nil
	}

	context.Exists = true
	seenOrgIDs := map[valuer.UUID]struct{}{}
	for _, user := range users {
		if _, ok := seenOrgIDs[user.OrgID]; ok {
			continue
		}
		seenOrgIDs[user.OrgID] = struct{}{}

		idx := slices.IndexFunc(orgs, func(org *types.Organization) bool {
			return org.ID == user.OrgID
		})

		if idx == -1 {
			continue
		}

		org := orgs[idx]
		orgContext, err := module.getOrgSessionContext(ctx, org, name, siteURL)
		if err != nil {
			// For some reason, there was an error in getting the org session context. Instead of failing the context call, we create a PasswordAuthNSupport for the org and add a warning.
			orgContext = authtypes.NewOrgSessionContext(org.ID, org.Name).AddPasswordAuthNSupport(authtypes.AuthNProviderEmailPassword).AddWarning(err)
		}

		context = context.AddOrgContext(orgContext)
	}

	return context, nil
}

func (module *module) CreatePasswordAuthNSession(ctx context.Context, authNProvider authtypes.AuthNProvider, email valuer.Email, password string, orgID valuer.UUID) (*authtypes.Token, error) {
	passwordAuthN, err := getProvider[authn.PasswordAuthN](authNProvider, module.authNs)
	if err != nil {
		return nil, err
	}

	identity, err := passwordAuthN.Authenticate(ctx, email.String(), password, orgID)
	if err != nil {
		return nil, err
	}

	return module.tokenizer.CreateToken(ctx, identity, map[string]string{}, nil)
}

func (module *module) CreateCallbackAuthNSession(ctx context.Context, authNProvider authtypes.AuthNProvider, values url.Values) (string, error) {
	callbackAuthN, err := getProvider[authn.CallbackAuthN](authNProvider, module.authNs)
	if err != nil {
		return "", err
	}

	callbackIdentity, err := callbackAuthN.HandleCallback(ctx, values)
	if err != nil {
		module.settings.Logger().ErrorContext(ctx, "failed to handle callback", errors.Attr(err), slog.Any("authn_provider", authNProvider))
		return "", err
	}

	if callbackIdentity.State.URL.Host != "" && !module.globalConfig.IsOriginAllowed(callbackIdentity.State.URL) {
		return "", errors.Newf(errors.TypeForbidden, global.ErrCodeOriginNotAllowed, "state redirect %q is not an allowed origin", callbackIdentity.State.URL.String())
	}

	authDomain, err := module.authDomain.GetByOrgIDAndID(ctx, callbackIdentity.OrgID, callbackIdentity.State.DomainID)
	if err != nil {
		return "", err
	}

	roleMapping := authDomain.RoleMapping()

	roleAttributeExists := false
	if roleMapping != nil && roleMapping.UseRoleAttribute && callbackIdentity.Role != "" {
		_, err := module.authz.GetByOrgIDAndName(ctx, callbackIdentity.OrgID, authtypes.NormalizeRoleName(callbackIdentity.Role))
		if err == nil {
			roleAttributeExists = true
		}
	}

	roleNames := roleMapping.NewRolesFromCallbackIdentity(callbackIdentity, roleAttributeExists)

	newUser, err := types.NewUser(callbackIdentity.Name, callbackIdentity.Email, callbackIdentity.OrgID, types.UserStatusActive)
	if err != nil {
		return "", err
	}

	newUser, err = module.userSetter.GetOrCreateUser(ctx, newUser, user.WithRoleNames(roleNames))
	if err != nil {
		return "", err
	}

	if err := newUser.ErrIfRoot(); err != nil {
		return "", errors.WithAdditionalf(err, "root user can only authenticate via password")
	}

	token, err := module.tokenizer.CreateToken(ctx, authtypes.NewPrincipalUserIdentity(newUser.ID, newUser.OrgID, newUser.Email, authtypes.IdentNProviderTokenizer), map[string]string{}, nil)
	if err != nil {
		return "", err
	}

	redirectURL := &url.URL{
		Scheme:   callbackIdentity.State.URL.Scheme,
		Host:     callbackIdentity.State.URL.Host,
		Path:     callbackIdentity.State.URL.Path,
		RawQuery: authtypes.NewURLValuesFromToken(token, module.GetRotationInterval(ctx)).Encode(),
	}

	return redirectURL.String(), nil
}

func (module *module) RotateSession(ctx context.Context, accessToken string, refreshToken string) (*authtypes.Token, error) {
	return module.tokenizer.RotateToken(ctx, accessToken, refreshToken)
}

func (module *module) DeleteSession(ctx context.Context, accessToken string) error {
	return module.tokenizer.DeleteToken(ctx, accessToken)
}

func (module *module) GetRotationInterval(context.Context) time.Duration {
	return module.tokenizer.Config().Rotation.Interval
}

func (module *module) getOrgSessionContext(ctx context.Context, org *types.Organization, name string, siteURL *url.URL) (*authtypes.OrgSessionContext, error) {
	authDomain, err := module.authDomain.GetByNameAndOrgID(ctx, name, org.ID)
	if err != nil && !errors.Ast(err, errors.TypeNotFound) {
		return nil, err
	}

	if authDomain == nil {
		return authtypes.NewOrgSessionContext(org.ID, org.Name).AddPasswordAuthNSupport(authtypes.AuthNProviderEmailPassword), nil
	}

	if !authDomain.Enabled() {
		return authtypes.NewOrgSessionContext(org.ID, org.Name).AddPasswordAuthNSupport(authtypes.AuthNProviderEmailPassword), nil
	}

	provider, err := getProvider[authn.CallbackAuthN](authDomain.Kind(), module.authNs)
	if err != nil {
		return nil, err
	}

	if !module.globalConfig.IsOriginAllowed(siteURL) {
		return nil, errors.Newf(errors.TypeInvalidInput, global.ErrCodeOriginNotAllowed, "ref %q is not an allowed origin", siteURL.String())
	}

	loginURL, err := provider.LoginURL(ctx, siteURL, authDomain)
	if err != nil {
		return nil, err
	}

	return authtypes.NewOrgSessionContext(org.ID, org.Name).AddCallbackAuthNSupport(authDomain.Kind(), loginURL), nil
}

func getProvider[T authn.AuthN](authNProvider authtypes.AuthNProvider, authNs map[authtypes.AuthNProvider]authn.AuthN) (T, error) {
	var provider T

	provider, ok := authNs[authNProvider].(T)
	if !ok {
		return provider, errors.New(errors.TypeNotFound, errors.CodeNotFound, "authn provider not found")
	}

	return provider, nil
}

func (module *module) GetOAuthServerMetadata(context.Context) *authtypes.OAuthServerMetadata {
	return authtypes.NewOAuthServerMetadata(module.globalConfig.ExternalURL)
}

func (module *module) CreateAuthRequest(ctx context.Context, request *authtypes.OAuthAuthorizeRequest) (*url.URL, error) {
	redirectURI, err := authtypes.NewAuthClientRedirectURI(request.RedirectURI)
	if err != nil {
		return nil, authtypes.NewOAuthError(http.StatusBadRequest, authtypes.OAuthErrorCodeInvalidRequest, "unknown client_id or redirect_uri")
	}

	clients, err := module.authClient.ListByClientID(ctx, request.ClientID)
	if err != nil {
		return nil, module.newOAuthServerError(ctx, err)
	}

	// Never redirect to a redirect URI that no enabled client lists.
	clients = slices.DeleteFunc(clients, func(client *authtypes.AuthClient) bool {
		return !client.Enabled || !client.HasRedirectURI(redirectURI)
	})
	if len(clients) == 0 {
		return nil, authtypes.NewOAuthError(http.StatusBadRequest, authtypes.OAuthErrorCodeInvalidRequest, "unknown client_id or redirect_uri")
	}

	if !slices.ContainsFunc(clients, func(client *authtypes.AuthClient) bool {
		return client.HasGrantType(authtypes.AuthClientGrantTypeAuthorizationCode)
	}) {
		return nil, authtypes.NewOAuthRedirectError(redirectURI.String(), request.State, authtypes.OAuthErrorCodeUnauthorizedClient, "client is not allowed the authorization_code grant")
	}

	// Auth requests are made before the user's org is known.
	authRequest, err := authtypes.NewAuthRequest(request, redirectURI)
	if err != nil {
		return nil, err
	}

	if err := module.cache.Set(ctx, emptyOrgID, module.authRequestCacheKey(authRequest.ID), authRequest, authtypes.AuthRequestTTL); err != nil {
		return nil, module.newOAuthServerError(ctx, err)
	}

	consentURL := module.globalConfig.ExternalURL.JoinPath("oauth", "consent")
	consentURL.RawQuery = url.Values{"req": {authRequest.ID.StringValue()}}.Encode()

	return consentURL, nil
}

func (module *module) CreateSessionByAuthCode(ctx context.Context, code string, codeVerifier string, clientID string, redirectURI string) (*authtypes.Token, error) {
	authCode := new(authtypes.AuthCode)
	if err := module.cache.GetAndDelete(ctx, emptyOrgID, module.authCodeCacheKey(code), authCode); err != nil {
		if errors.Ast(err, errors.TypeNotFound) {
			return nil, authtypes.NewOAuthError(http.StatusBadRequest, authtypes.OAuthErrorCodeInvalidGrant, "invalid code")
		}

		return nil, module.newOAuthServerError(ctx, err)
	}

	if authCode.IsExpired() {
		return nil, authtypes.NewOAuthError(http.StatusBadRequest, authtypes.OAuthErrorCodeInvalidGrant, "invalid code")
	}

	if authCode.ClientID != clientID || authCode.RedirectURI.String() != redirectURI {
		return nil, authtypes.NewOAuthError(http.StatusBadRequest, authtypes.OAuthErrorCodeInvalidGrant, "client_id or redirect_uri does not match the code")
	}

	client, err := module.authClient.Get(ctx, authCode.OrgID, authCode.AuthClientID)
	if err != nil {
		if errors.Ast(err, errors.TypeNotFound) {
			return nil, authtypes.NewOAuthError(http.StatusUnauthorized, authtypes.OAuthErrorCodeInvalidClient, "unknown client")
		}

		return nil, module.newOAuthServerError(ctx, err)
	}

	if !client.Enabled {
		return nil, authtypes.NewOAuthError(http.StatusUnauthorized, authtypes.OAuthErrorCodeInvalidClient, "client is disabled")
	}

	if !client.HasGrantType(authtypes.AuthClientGrantTypeAuthorizationCode) {
		return nil, authtypes.NewOAuthError(http.StatusBadRequest, authtypes.OAuthErrorCodeUnauthorizedClient, "client is not allowed the authorization_code grant")
	}

	if !authCode.VerifyCodeVerifier(codeVerifier) {
		return nil, authtypes.NewOAuthError(http.StatusBadRequest, authtypes.OAuthErrorCodeInvalidGrant, "invalid code_verifier")
	}

	user, err := module.userGetter.GetUserByOrgIDAndID(ctx, authCode.OrgID, authCode.UserID)
	if err != nil {
		if errors.Ast(err, errors.TypeNotFound) {
			return nil, authtypes.NewOAuthError(http.StatusBadRequest, authtypes.OAuthErrorCodeInvalidGrant, "user does not exist")
		}

		return nil, module.newOAuthServerError(ctx, err)
	}

	if err := user.ErrIfDeleted(); err != nil {
		return nil, authtypes.NewOAuthError(http.StatusBadRequest, authtypes.OAuthErrorCodeInvalidGrant, "user does not exist")
	}

	token, err := module.tokenizer.CreateToken(ctx, authtypes.NewPrincipalUserIdentity(user.ID, user.OrgID, user.Email, authtypes.IdentNProviderTokenizer), map[string]string{}, &client.ID)
	if err != nil {
		return nil, module.newOAuthServerError(ctx, err)
	}

	return token, nil
}

func (module *module) RotateSessionByRefreshToken(ctx context.Context, refreshToken string, clientID string) (*authtypes.Token, error) {
	clients, err := module.authClient.ListByClientID(ctx, clientID)
	if err != nil {
		return nil, module.newOAuthServerError(ctx, err)
	}

	clients = slices.DeleteFunc(clients, func(client *authtypes.AuthClient) bool {
		return !client.Enabled || !client.HasGrantType(authtypes.AuthClientGrantTypeRefreshToken)
	})
	if len(clients) == 0 {
		return nil, authtypes.NewOAuthError(http.StatusUnauthorized, authtypes.OAuthErrorCodeInvalidClient, "unknown client or client is not allowed the refresh_token grant")
	}

	token, err := module.tokenizer.GetTokenByRefreshToken(ctx, refreshToken)
	if err != nil {
		if errors.Ast(err, errors.TypeUnauthenticated) || errors.Ast(err, errors.TypeNotFound) {
			return nil, authtypes.NewOAuthError(http.StatusBadRequest, authtypes.OAuthErrorCodeInvalidGrant, "invalid refresh_token")
		}

		return nil, module.newOAuthServerError(ctx, err)
	}

	if !token.IsIssuedToAny(clients) {
		return nil, authtypes.NewOAuthError(http.StatusBadRequest, authtypes.OAuthErrorCodeInvalidGrant, "invalid refresh_token")
	}

	token, err = module.tokenizer.RotateTokenByRefreshToken(ctx, refreshToken)
	if err != nil {
		if errors.Ast(err, errors.TypeUnauthenticated) || errors.Ast(err, errors.TypeNotFound) {
			return nil, authtypes.NewOAuthError(http.StatusBadRequest, authtypes.OAuthErrorCodeInvalidGrant, "invalid refresh_token")
		}

		return nil, module.newOAuthServerError(ctx, err)
	}

	return token, nil
}

func (module *module) RevokeSession(ctx context.Context, token string, tokenTypeHint string, clientID string) error {
	clients, err := module.authClient.ListByClientID(ctx, clientID)
	if err != nil {
		return module.newOAuthServerError(ctx, err)
	}

	clients = slices.DeleteFunc(clients, func(client *authtypes.AuthClient) bool { return !client.Enabled })
	if len(clients) == 0 {
		return authtypes.NewOAuthError(http.StatusUnauthorized, authtypes.OAuthErrorCodeInvalidClient, "unknown client")
	}

	revokers := []struct {
		getToken    func(context.Context, string) (*authtypes.Token, error)
		deleteToken func(context.Context, string) error
	}{
		{getToken: module.tokenizer.GetTokenByAccessToken, deleteToken: module.tokenizer.DeleteToken},
		{getToken: module.tokenizer.GetTokenByRefreshToken, deleteToken: module.tokenizer.DeleteTokenByRefreshToken},
	}
	if tokenTypeHint == authtypes.OAuthTokenTypeHintRefreshToken {
		slices.Reverse(revokers)
	}

	for _, revoker := range revokers {
		existingToken, err := revoker.getToken(ctx, token)
		if err != nil {
			if errors.Ast(err, errors.TypeUnauthenticated) || errors.Ast(err, errors.TypeNotFound) {
				continue
			}

			return module.newOAuthServerError(ctx, err)
		}

		if existingToken.AuthClientID == nil {
			return nil
		}

		if !existingToken.IsIssuedToAny(clients) {
			return authtypes.NewOAuthError(http.StatusBadRequest, authtypes.OAuthErrorCodeInvalidRequest, "token was not issued to the client")
		}

		if err := revoker.deleteToken(ctx, token); err != nil && !errors.Ast(err, errors.TypeNotFound) {
			return module.newOAuthServerError(ctx, err)
		}

		return nil
	}

	return nil
}

func (module *module) GetAuthRequest(ctx context.Context, orgID valuer.UUID, id valuer.UUID) (*authtypes.GettableAuthRequest, error) {
	authRequest, client, err := module.getAuthRequestAndClient(ctx, orgID, id)
	if err != nil {
		return nil, err
	}

	return authtypes.NewGettableAuthRequest(authRequest, client), nil
}

func (module *module) CreateAuthCode(ctx context.Context, orgID valuer.UUID, userID valuer.UUID, id valuer.UUID) (*url.URL, error) {
	_, client, err := module.getAuthRequestAndClient(ctx, orgID, id)
	if err != nil {
		return nil, err
	}

	// Approve at most once: a concurrent approval or denial misses here.
	authRequest := new(authtypes.AuthRequest)
	if err := module.cache.GetAndDelete(ctx, emptyOrgID, module.authRequestCacheKey(id), authRequest); err != nil {
		if errors.Ast(err, errors.TypeNotFound) {
			return nil, authtypes.ErrAuthRequestNotFound(id)
		}

		return nil, err
	}

	code, authCode := authtypes.NewAuthCode(orgID, userID, client, authRequest)
	if err := module.cache.Set(ctx, emptyOrgID, module.authCodeCacheKey(code), authCode, authtypes.AuthCodeTTL); err != nil {
		return nil, err
	}

	return authRequest.ApprovedRedirectURL(code)
}

func (module *module) DeleteAuthRequest(ctx context.Context, orgID valuer.UUID, id valuer.UUID) (*url.URL, error) {
	if _, _, err := module.getAuthRequestAndClient(ctx, orgID, id); err != nil {
		return nil, err
	}

	// Deny at most once: a concurrent approval or denial misses here.
	authRequest := new(authtypes.AuthRequest)
	if err := module.cache.GetAndDelete(ctx, emptyOrgID, module.authRequestCacheKey(id), authRequest); err != nil {
		if errors.Ast(err, errors.TypeNotFound) {
			return nil, authtypes.ErrAuthRequestNotFound(id)
		}

		return nil, err
	}

	return authRequest.DeniedRedirectURL()
}

// getAuthRequestAndClient answers not found unless the auth request is live and an enabled client of the org lists its redirect URI and the authorization_code grant.
func (module *module) getAuthRequestAndClient(ctx context.Context, orgID valuer.UUID, id valuer.UUID) (*authtypes.AuthRequest, *authtypes.AuthClient, error) {
	authRequest := new(authtypes.AuthRequest)
	if err := module.cache.Get(ctx, emptyOrgID, module.authRequestCacheKey(id), authRequest); err != nil {
		if errors.Ast(err, errors.TypeNotFound) {
			return nil, nil, authtypes.ErrAuthRequestNotFound(id)
		}

		return nil, nil, err
	}

	if authRequest.IsExpired() {
		return nil, nil, authtypes.ErrAuthRequestNotFound(id)
	}

	client, err := module.authClient.GetByOrgIDAndClientID(ctx, orgID, authRequest.ClientID)
	if err != nil {
		if errors.Ast(err, errors.TypeNotFound) {
			return nil, nil, authtypes.ErrAuthRequestNotFound(id)
		}

		return nil, nil, err
	}

	if !client.Enabled || !client.HasRedirectURI(authRequest.RedirectURI) || !client.HasGrantType(authtypes.AuthClientGrantTypeAuthorizationCode) {
		return nil, nil, authtypes.ErrAuthRequestNotFound(id)
	}

	return authRequest, client, nil
}

func (module *module) newOAuthServerError(ctx context.Context, err error) error {
	module.settings.Logger().ErrorContext(ctx, "oauth request failed", errors.Attr(err))
	return authtypes.NewOAuthError(http.StatusInternalServerError, authtypes.OAuthErrorCodeServerError, "internal server error")
}

func (module *module) authRequestCacheKey(id valuer.UUID) string {
	return "auth_request::" + id.StringValue()
}

func (module *module) authCodeCacheKey(code string) string {
	return "auth_code::" + cachetypes.NewSha1CacheKey(code)
}
