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

	// Get the OAuth authorization server metadata.
	GetOAuthServerMetadata(ctx context.Context) *authtypes.OAuthServerMetadata

	// Create an OAuth auth request and return the consent URL to redirect to. Errors the client should see are *authtypes.OAuthError.
	CreateAuthRequest(ctx context.Context, request *authtypes.OAuthAuthorizeRequest) (*url.URL, error)

	// Create a session for an OAuth client from an auth code. Errors the client should see are *authtypes.OAuthError.
	CreateSessionByAuthCode(ctx context.Context, code string, codeVerifier string, clientID string, redirectURI string) (*authtypes.Token, error)

	// Rotate a session for an OAuth client by refresh token. Errors the client should see are *authtypes.OAuthError.
	RotateSessionByRefreshToken(ctx context.Context, refreshToken string, clientID string) (*authtypes.Token, error)

	// Revoke a session by access or refresh token, trying the hinted kind first. Unknown tokens are not an error.
	RevokeSession(ctx context.Context, token string, tokenTypeHint string) error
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

	// Get the OAuth authorization server metadata.
	GetOAuthServerMetadata(http.ResponseWriter, *http.Request)

	// Start the OAuth authorization code flow.
	AuthorizeOAuth(http.ResponseWriter, *http.Request)

	// Issue OAuth tokens for the authorization_code and refresh_token grants.
	CreateOAuthToken(http.ResponseWriter, *http.Request)

	// Revoke an OAuth token.
	RevokeOAuthToken(http.ResponseWriter, *http.Request)
}
