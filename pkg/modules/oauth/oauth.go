package oauth

import (
	"context"
	"net/http"
	"net/url"
	"time"

	"github.com/SigNoz/signoz/pkg/types/authtypes"
)

// Module returns *authtypes.OAuthError for every error the client should see; any other error is a server_error.
type Module interface {
	// Gets the RFC 8414 authorization server metadata.
	GetServerMetadata(context.Context) *authtypes.OAuthServerMetadata

	// Saves the authorization request and returns the consent URL to redirect to.
	Authorize(context.Context, *authtypes.OAuthAuthorizeRequest) (*url.URL, error)

	// Exchanges an authorization code for a token. Takes the code, code verifier, client ID and redirect URI.
	ExchangeAuthorizationCode(context.Context, string, string, string, string) (*authtypes.Token, error)

	// Rotates a token by refresh token. Takes the refresh token and client ID.
	ExchangeRefreshToken(context.Context, string, string) (*authtypes.Token, error)

	// Revokes an access or refresh token. Takes the token and token type hint. Unknown tokens are not an error.
	Revoke(context.Context, string, string)

	// Gets the rotation interval of the tokens.
	GetRotationInterval(context.Context) time.Duration
}

type Handler interface {
	// Gets the authorization server metadata.
	GetServerMetadata(http.ResponseWriter, *http.Request)

	// Starts the authorization code flow.
	Authorize(http.ResponseWriter, *http.Request)

	// Issues tokens for the authorization_code and refresh_token grants.
	Token(http.ResponseWriter, *http.Request)

	// Revokes a token.
	Revoke(http.ResponseWriter, *http.Request)
}
