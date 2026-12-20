package imploauth

import (
	"context"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"log/slog"
	"net/http"
	"net/url"
	"regexp"
	"slices"
	"strings"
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

var codeVerifierPattern = regexp.MustCompile(`^[A-Za-z0-9._~-]+$`)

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

func (module *module) GetMetadata(context.Context) *oauth.AuthorizationServerMetadata {
	return &oauth.AuthorizationServerMetadata{
		Issuer:                                 module.externalURL(),
		AuthorizationEndpoint:                  module.externalEndpoint("/oauth/authorize"),
		TokenEndpoint:                          module.externalEndpoint("/oauth/token"),
		RevocationEndpoint:                     module.externalEndpoint("/oauth/revoke"),
		ResponseTypesSupported:                 []string{"code"},
		GrantTypesSupported:                    []string{authtypes.AuthClientGrantTypeAuthorizationCode, authtypes.AuthClientGrantTypeRefreshToken},
		CodeChallengeMethodsSupported:          []string{"S256"},
		TokenEndpointAuthMethodsSupported:      []string{"none"},
		RevocationEndpointAuthMethodsSupported: []string{"none"},
	}
}

func (module *module) Authorize(ctx context.Context, values url.Values) (string, error) {
	clientID := values.Get("client_id")
	redirectURI := values.Get("redirect_uri")
	state := values.Get("state")

	clients, err := module.authClient.ListByClientID(ctx, clientID)
	if err != nil {
		return "", module.serverError(ctx, "failed to list OAuth clients", err)
	}

	matchingClients := make([]*authtypes.AuthClient, 0, len(clients))
	for _, client := range clients {
		if isEnabled(client) && slices.Contains(client.RedirectURIs, redirectURI) {
			matchingClients = append(matchingClients, client)
		}
	}
	if len(matchingClients) == 0 {
		return "", oauth.NewError(oauth.ErrorInvalidRequest, "The client or redirect URI is invalid.", http.StatusBadRequest)
	}

	if values.Get("response_type") != "code" {
		return "", oauth.NewError(oauth.ErrorUnsupportedResponseType, "The response type must be code.", http.StatusBadRequest).WithRedirect(redirectURI, state)
	}
	if values.Get("code_challenge_method") != "S256" {
		return "", oauth.NewError(oauth.ErrorInvalidRequest, "The code challenge method must be S256.", http.StatusBadRequest).WithRedirect(redirectURI, state)
	}
	if !validCodeChallenge(values.Get("code_challenge")) {
		return "", oauth.NewError(oauth.ErrorInvalidRequest, "The code challenge must be 43 base64url characters.", http.StatusBadRequest).WithRedirect(redirectURI, state)
	}

	authorizationCodeAllowed := false
	for _, client := range matchingClients {
		if slices.Contains(client.GrantTypes, authtypes.AuthClientGrantTypeAuthorizationCode) {
			authorizationCodeAllowed = true
			break
		}
	}
	if !authorizationCodeAllowed {
		return "", oauth.NewError(oauth.ErrorUnauthorizedClient, "The client is not authorized to use the authorization code grant.", http.StatusBadRequest).WithRedirect(redirectURI, state)
	}

	now := time.Now()
	request := &authtypes.AuthRequest{
		ID:                  valuer.GenerateUUID(),
		ClientID:            clientID,
		RedirectURI:         redirectURI,
		Scopes:              strings.Fields(values.Get("scope")),
		State:               state,
		Resource:            values.Get("resource"),
		CodeChallenge:       values.Get("code_challenge"),
		CodeChallengeMethod: "S256",
		ExpiresAt:           now.Add(authtypes.AuthRequestTTL),
		CreatedAt:           now,
	}
	if err := module.cache.Set(ctx, valuer.UUID{}, authtypes.AuthRequestCacheKey(request.ID), request, authtypes.AuthRequestTTL); err != nil {
		return "", module.serverError(ctx, "failed to save OAuth authorization request", err).WithRedirect(redirectURI, state)
	}

	return module.externalEndpoint("/oauth/consent") + "?req=" + url.QueryEscape(request.ID.StringValue()), nil
}

func (module *module) CreateToken(ctx context.Context, values url.Values) (*oauth.TokenResponse, error) {
	switch values.Get("grant_type") {
	case authtypes.AuthClientGrantTypeAuthorizationCode:
		return module.createTokenFromAuthorizationCode(ctx, values)
	case authtypes.AuthClientGrantTypeRefreshToken:
		return module.createTokenFromRefreshToken(ctx, values)
	default:
		return nil, oauth.NewError(oauth.ErrorUnsupportedGrantType, "The grant type is not supported.", http.StatusBadRequest)
	}
}

func (module *module) Revoke(ctx context.Context, token string, tokenTypeHint string) error {
	firstDelete := module.tokenizer.DeleteToken
	firstKind := "access_token"
	secondDelete := module.tokenizer.DeleteTokenByRefreshToken
	secondKind := authtypes.AuthClientGrantTypeRefreshToken
	if tokenTypeHint == authtypes.AuthClientGrantTypeRefreshToken {
		firstDelete, secondDelete = secondDelete, firstDelete
		firstKind, secondKind = secondKind, firstKind
	}

	if err := firstDelete(ctx, token); err != nil {
		module.settings.Logger().WarnContext(ctx, "failed to revoke OAuth token", errors.Attr(err), slog.String("token_type", firstKind))
	}
	if err := secondDelete(ctx, token); err != nil {
		module.settings.Logger().WarnContext(ctx, "failed to revoke OAuth token", errors.Attr(err), slog.String("token_type", secondKind))
	}

	return nil
}

func (module *module) createTokenFromAuthorizationCode(ctx context.Context, values url.Values) (*oauth.TokenResponse, error) {
	code := values.Get("code")
	if code == "" {
		return nil, invalidGrantError()
	}

	authCode := new(authtypes.AuthCode)
	if err := module.cache.GetAndDelete(ctx, valuer.UUID{}, authtypes.AuthCodeCacheKey(code), authCode); err != nil {
		if errors.Ast(err, errors.TypeNotFound) {
			return nil, invalidGrantError()
		}
		return nil, module.serverError(ctx, "failed to consume OAuth authorization code", err)
	}
	if authCode.IsExpired() {
		return nil, invalidGrantError()
	}
	if values.Get("client_id") != authCode.ClientID || values.Get("redirect_uri") != authCode.RedirectURI {
		return nil, invalidGrantError()
	}

	client, err := module.authClient.Get(ctx, authCode.OrgID, authCode.AuthClientID)
	if err != nil {
		if errors.Ast(err, errors.TypeNotFound) {
			return nil, invalidClientError()
		}
		return nil, module.serverError(ctx, "failed to get OAuth client", err)
	}
	if !isEnabled(client) {
		return nil, invalidClientError()
	}

	if authCode.CodeChallengeMethod != "S256" || !validCodeVerifier(values.Get("code_verifier")) {
		return nil, invalidGrantError()
	}
	digest := sha256.Sum256([]byte(values.Get("code_verifier")))
	challenge := base64.RawURLEncoding.EncodeToString(digest[:])
	if subtle.ConstantTimeCompare([]byte(challenge), []byte(authCode.CodeChallenge)) != 1 {
		return nil, invalidGrantError()
	}

	user, err := module.userGetter.GetUserByOrgIDAndID(ctx, authCode.OrgID, authCode.UserID)
	if err != nil {
		if errors.Ast(err, errors.TypeNotFound) {
			return nil, invalidGrantError()
		}
		return nil, module.serverError(ctx, "failed to get OAuth user", err)
	}

	identity := authtypes.NewPrincipalUserIdentity(user.ID, user.OrgID, user.Email, authtypes.IdentNProviderTokenizer)
	token, err := module.tokenizer.CreateToken(ctx, identity, map[string]string{})
	if err != nil {
		return nil, module.serverError(ctx, "failed to create OAuth token", err)
	}

	return oauth.NewTokenResponse(token, int(module.tokenizer.Config().Rotation.Interval.Seconds())), nil
}

func (module *module) createTokenFromRefreshToken(ctx context.Context, values url.Values) (*oauth.TokenResponse, error) {
	clients, err := module.authClient.ListByClientID(ctx, values.Get("client_id"))
	if err != nil {
		return nil, module.serverError(ctx, "failed to list OAuth clients", err)
	}

	clientAllowed := false
	for _, client := range clients {
		if isEnabled(client) && slices.Contains(client.GrantTypes, authtypes.AuthClientGrantTypeRefreshToken) {
			clientAllowed = true
			break
		}
	}
	if !clientAllowed {
		return nil, invalidClientError()
	}

	token, err := module.tokenizer.RotateTokenByRefreshToken(ctx, values.Get("refresh_token"))
	if err != nil {
		if errors.Ast(err, errors.TypeUnauthenticated) || errors.Ast(err, errors.TypeNotFound) {
			return nil, invalidGrantError()
		}
		return nil, module.serverError(ctx, "failed to rotate OAuth token", err)
	}

	return oauth.NewTokenResponse(token, int(module.tokenizer.Config().Rotation.Interval.Seconds())), nil
}

func (module *module) externalURL() string {
	if module.globalConfig.ExternalURL == nil {
		return ""
	}
	return strings.TrimRight(module.globalConfig.ExternalURL.String(), "/")
}

func (module *module) externalEndpoint(endpoint string) string {
	return module.externalURL() + endpoint
}

func (module *module) serverError(ctx context.Context, message string, cause error) *oauth.Error {
	module.settings.Logger().ErrorContext(ctx, message, errors.Attr(cause))
	return oauth.NewServerError(cause)
}

func invalidGrantError() *oauth.Error {
	return oauth.NewError(oauth.ErrorInvalidGrant, "The grant is invalid, expired, or already used.", http.StatusBadRequest)
}

func invalidClientError() *oauth.Error {
	return oauth.NewError(oauth.ErrorInvalidClient, "The client is unknown or disabled.", http.StatusUnauthorized)
}

func isEnabled(client *authtypes.AuthClient) bool {
	return client != nil && client.Enabled != nil && *client.Enabled
}

func validCodeChallenge(challenge string) bool {
	if len(challenge) != 43 {
		return false
	}
	decoded, err := base64.RawURLEncoding.DecodeString(challenge)
	return err == nil && len(decoded) == sha256.Size
}

func validCodeVerifier(verifier string) bool {
	return len(verifier) >= 43 && len(verifier) <= 128 && codeVerifierPattern.MatchString(verifier)
}
