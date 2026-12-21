package imploauth

import (
	"context"
	"net/http"
	"net/url"
	"slices"
	"time"

	"github.com/SigNoz/signoz/pkg/cache"
	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/factory"
	"github.com/SigNoz/signoz/pkg/global"
	"github.com/SigNoz/signoz/pkg/modules/authclient"
	"github.com/SigNoz/signoz/pkg/modules/oauth"
	"github.com/SigNoz/signoz/pkg/modules/user"
	"github.com/SigNoz/signoz/pkg/tokenizer"
	"github.com/SigNoz/signoz/pkg/types/authtypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

// Auth requests and codes are created before the user's org is known.
var emptyOrgID = valuer.UUID{}

type module struct {
	settings     factory.ScopedProviderSettings
	authClient   authclient.Module
	cache        cache.Cache
	tokenizer    tokenizer.Tokenizer
	userGetter   user.Getter
	globalConfig global.Config
}

func NewModule(providerSettings factory.ProviderSettings, authClient authclient.Module, cache cache.Cache, tokenizer tokenizer.Tokenizer, userGetter user.Getter, globalConfig global.Config) oauth.Module {
	return &module{
		settings:     factory.NewScopedProviderSettings(providerSettings, "github.com/SigNoz/signoz/pkg/modules/oauth/imploauth"),
		authClient:   authClient,
		cache:        cache,
		tokenizer:    tokenizer,
		userGetter:   userGetter,
		globalConfig: globalConfig,
	}
}

func (module *module) GetServerMetadata(context.Context) *authtypes.OAuthServerMetadata {
	return authtypes.NewOAuthServerMetadata(module.globalConfig.ExternalURL)
}

func (module *module) Authorize(ctx context.Context, request *authtypes.OAuthAuthorizeRequest) (*url.URL, error) {
	clients, err := module.authClient.ListByClientID(ctx, request.ClientID)
	if err != nil {
		return nil, err
	}

	// Never redirect to a redirect URI that no enabled client lists.
	clients = slices.DeleteFunc(clients, func(client *authtypes.AuthClient) bool {
		return !client.Enabled || !client.HasRedirectURI(request.RedirectURI)
	})
	if len(clients) == 0 {
		return nil, authtypes.NewOAuthError(http.StatusBadRequest, authtypes.OAuthErrorCodeInvalidRequest, "unknown client_id or redirect_uri")
	}

	if err := request.Validate(); err != nil {
		return nil, err
	}

	if !slices.ContainsFunc(clients, func(client *authtypes.AuthClient) bool {
		return client.HasGrantType(authtypes.AuthClientGrantTypeAuthorizationCode)
	}) {
		return nil, authtypes.NewOAuthRedirectError(request.RedirectURI, request.State, authtypes.OAuthErrorCodeUnauthorizedClient, "client is not allowed the authorization_code grant")
	}

	authRequest := authtypes.NewAuthRequest(request)
	if err := module.cache.Set(ctx, emptyOrgID, authtypes.AuthRequestCacheKey(authRequest.ID), authRequest, authtypes.AuthRequestTTL); err != nil {
		return nil, err
	}

	consentURL := module.globalConfig.ExternalURL.JoinPath("oauth", "consent")
	consentURL.RawQuery = url.Values{"req": {authRequest.ID.StringValue()}}.Encode()

	return consentURL, nil
}

func (module *module) ExchangeAuthorizationCode(ctx context.Context, code string, codeVerifier string, clientID string, redirectURI string) (*authtypes.Token, error) {
	authCode := new(authtypes.AuthCode)
	if err := module.cache.GetAndDelete(ctx, emptyOrgID, authtypes.AuthCodeCacheKey(code), authCode); err != nil {
		if errors.Ast(err, errors.TypeNotFound) {
			return nil, authtypes.NewOAuthError(http.StatusBadRequest, authtypes.OAuthErrorCodeInvalidGrant, "invalid code")
		}

		return nil, err
	}

	if authCode.IsExpired() {
		return nil, authtypes.NewOAuthError(http.StatusBadRequest, authtypes.OAuthErrorCodeInvalidGrant, "invalid code")
	}

	if authCode.ClientID != clientID || authCode.RedirectURI != redirectURI {
		return nil, authtypes.NewOAuthError(http.StatusBadRequest, authtypes.OAuthErrorCodeInvalidGrant, "client_id or redirect_uri does not match the code")
	}

	client, err := module.authClient.Get(ctx, authCode.OrgID, authCode.AuthClientID)
	if err != nil {
		if errors.Ast(err, errors.TypeNotFound) {
			return nil, authtypes.NewOAuthError(http.StatusUnauthorized, authtypes.OAuthErrorCodeInvalidClient, "unknown client")
		}

		return nil, err
	}

	if !client.Enabled {
		return nil, authtypes.NewOAuthError(http.StatusUnauthorized, authtypes.OAuthErrorCodeInvalidClient, "client is disabled")
	}

	if !authCode.VerifyCodeVerifier(codeVerifier) {
		return nil, authtypes.NewOAuthError(http.StatusBadRequest, authtypes.OAuthErrorCodeInvalidGrant, "invalid code_verifier")
	}

	user, err := module.userGetter.GetUserByOrgIDAndID(ctx, authCode.OrgID, authCode.UserID)
	if err != nil {
		if errors.Ast(err, errors.TypeNotFound) {
			return nil, authtypes.NewOAuthError(http.StatusBadRequest, authtypes.OAuthErrorCodeInvalidGrant, "user does not exist")
		}

		return nil, err
	}

	if err := user.ErrIfDeleted(); err != nil {
		return nil, authtypes.NewOAuthError(http.StatusBadRequest, authtypes.OAuthErrorCodeInvalidGrant, "user does not exist")
	}

	return module.tokenizer.CreateToken(ctx, authtypes.NewPrincipalUserIdentity(user.ID, user.OrgID, user.Email, authtypes.IdentNProviderTokenizer), map[string]string{})
}

func (module *module) ExchangeRefreshToken(ctx context.Context, refreshToken string, clientID string) (*authtypes.Token, error) {
	clients, err := module.authClient.ListByClientID(ctx, clientID)
	if err != nil {
		return nil, err
	}

	if !slices.ContainsFunc(clients, func(client *authtypes.AuthClient) bool {
		return client.Enabled && client.HasGrantType(authtypes.AuthClientGrantTypeRefreshToken)
	}) {
		return nil, authtypes.NewOAuthError(http.StatusUnauthorized, authtypes.OAuthErrorCodeInvalidClient, "unknown client or client is not allowed the refresh_token grant")
	}

	token, err := module.tokenizer.RotateTokenByRefreshToken(ctx, refreshToken)
	if err != nil {
		if errors.Ast(err, errors.TypeUnauthenticated) || errors.Ast(err, errors.TypeNotFound) {
			return nil, authtypes.NewOAuthError(http.StatusBadRequest, authtypes.OAuthErrorCodeInvalidGrant, "invalid refresh_token")
		}

		return nil, err
	}

	return token, nil
}

func (module *module) Revoke(ctx context.Context, token string, tokenTypeHint string) {
	deletes := []func(context.Context, string) error{module.tokenizer.DeleteToken, module.tokenizer.DeleteTokenByRefreshToken}
	if tokenTypeHint == authtypes.OAuthTokenTypeHintRefreshToken {
		slices.Reverse(deletes)
	}

	for _, deleteToken := range deletes {
		if err := deleteToken(ctx, token); err != nil && !errors.Ast(err, errors.TypeNotFound) {
			module.settings.Logger().ErrorContext(ctx, "failed to revoke token", errors.Attr(err))
		}
	}
}

func (module *module) GetRotationInterval(context.Context) time.Duration {
	return module.tokenizer.Config().Rotation.Interval
}
