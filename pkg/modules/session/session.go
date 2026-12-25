package session

import (
	"context"
	"net/http"
	"net/url"
	"time"

	"github.com/SigNoz/signoz/pkg/types/authtypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

type Module interface {
	// Gets the session context for the user. The context contains information on what the user has to do in order to create a session.
	GetSessionContext(ctx context.Context, email valuer.Email, siteURL *url.URL) (*authtypes.SessionContext, error)

	// Create a session for a user using password authn provider.
	CreatePasswordAuthNSession(ctx context.Context, authNProvider authtypes.AuthNProvider, email valuer.Email, password string, orgID valuer.UUID) (*authtypes.Token, error)

	// Create a session for a user using callback authn providers.
	CreateCallbackAuthNSession(ctx context.Context, authNProvider authtypes.AuthNProvider, values url.Values) (string, error)

	// Rotate a token.
	RotateSession(ctx context.Context, accessToken string, refreshToken string) (*authtypes.Token, error)

	// Delete a session.
	DeleteSession(ctx context.Context, accessToken string) error

	// Get the rotation interval for the session.
	GetRotationInterval(ctx context.Context) time.Duration

	GetOAuthServerMetadata(ctx context.Context) *authtypes.OAuthServerMetadata

	// Returns the consent URL to redirect to. Errors the client should see are *authtypes.OAuthError.
	CreateAuthRequest(ctx context.Context, request *authtypes.OAuthAuthorizeRequest) (*url.URL, error)

	// Errors the client should see are *authtypes.OAuthError.
	CreateSessionByAuthCode(ctx context.Context, code string, codeVerifier string, clientID string, redirectURI string) (*authtypes.Token, error)

	// Errors the client should see are *authtypes.OAuthError.
	RotateSessionByRefreshToken(ctx context.Context, refreshToken string, clientID string) (*authtypes.Token, error)

	// Tries the hinted token kind first. Unknown tokens and tokens issued by SigNoz's own login are ignored. Errors the client should see are *authtypes.OAuthError.
	RevokeSession(ctx context.Context, token string, tokenTypeHint string, clientID string) error

	// Returns what the consent page shows without consuming the auth request.
	GetAuthRequest(ctx context.Context, orgID valuer.UUID, id valuer.UUID) (*authtypes.GettableAuthRequest, error)

	// Consumes the auth request and returns the redirect URL carrying the auth code.
	CreateAuthCode(ctx context.Context, orgID valuer.UUID, userID valuer.UUID, id valuer.UUID) (*url.URL, error)

	// Consumes the auth request and returns the redirect URL carrying access_denied.
	DeleteAuthRequest(ctx context.Context, orgID valuer.UUID, id valuer.UUID) (*url.URL, error)
}

type Handler interface {
	// Get the session context for the user.
	GetSessionContext(http.ResponseWriter, *http.Request)

	// Create a session for a user using email and password.
	CreateSessionByEmailPassword(http.ResponseWriter, *http.Request)

	// Create a session for a user using google callback.
	CreateSessionByGoogleCallback(http.ResponseWriter, *http.Request)

	// Create a session for a user using saml callback.
	CreateSessionBySAMLCallback(http.ResponseWriter, *http.Request)

	// Create a session for a user using oidc callback.
	CreateSessionByOIDCCallback(http.ResponseWriter, *http.Request)

	// Rotate a token.
	RotateSession(http.ResponseWriter, *http.Request)

	// Delete a session.
	DeleteSession(http.ResponseWriter, *http.Request)

	GetOAuthServerMetadata(http.ResponseWriter, *http.Request)

	AuthorizeOAuth(http.ResponseWriter, *http.Request)

	// Serves the authorization_code and refresh_token grants.
	CreateOAuthToken(http.ResponseWriter, *http.Request)

	RevokeOAuthToken(http.ResponseWriter, *http.Request)

	GetAuthRequest(http.ResponseWriter, *http.Request)

	CreateAuthCode(http.ResponseWriter, *http.Request)

	DeleteAuthRequest(http.ResponseWriter, *http.Request)
}
