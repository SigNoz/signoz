package authtypes

import (
	"net/http"
	"net/url"
	"regexp"
	"strings"
	"time"
)

const (
	OAuthResponseTypeCode          = "code"
	OAuthCodeChallengeMethodS256   = "S256"
	OAuthAuthMethodNone            = "none"
	OAuthTokenTypeBearer           = "Bearer"
	OAuthTokenTypeHintRefreshToken = "refresh_token"

	// RFC 9110 §4.1 recommends supporting URIs of at least 8000 octets.
	OAuthAuthorizeQueryMaxBytes = 8192
)

// RFC 7636 §4.2: base64url(sha256) without padding is 43 characters.
var oauthCodeChallengeRegex = regexp.MustCompile(`^[A-Za-z0-9_-]{43}$`)

type OAuthServerMetadata struct {
	Issuer                                 string                `json:"issuer" required:"true" description:"The issuer identifier of the authorization server."`
	AuthorizationEndpoint                  string                `json:"authorization_endpoint" required:"true" description:"The URL of the authorization endpoint."`
	TokenEndpoint                          string                `json:"token_endpoint" required:"true" description:"The URL of the token endpoint."`
	RevocationEndpoint                     string                `json:"revocation_endpoint" required:"true" description:"The URL of the revocation endpoint."`
	ResponseTypesSupported                 []string              `json:"response_types_supported" required:"true" description:"The supported response types."`
	GrantTypesSupported                    []AuthClientGrantType `json:"grant_types_supported" required:"true" description:"The supported grant types."`
	CodeChallengeMethodsSupported          []string              `json:"code_challenge_methods_supported" required:"true" description:"The supported PKCE code challenge methods."`
	TokenEndpointAuthMethodsSupported      []string              `json:"token_endpoint_auth_methods_supported" required:"true" description:"The client authentication methods supported by the token endpoint."`
	RevocationEndpointAuthMethodsSupported []string              `json:"revocation_endpoint_auth_methods_supported" required:"true" description:"The client authentication methods supported by the revocation endpoint."`
}

type OAuthToken struct {
	AccessToken  string `json:"access_token" required:"true" description:"The access token."`
	TokenType    string `json:"token_type" required:"true" description:"The token type. Always Bearer."`
	ExpiresIn    int    `json:"expires_in" required:"true" description:"The lifetime of the access token in seconds."`
	RefreshToken string `json:"refresh_token" required:"true" description:"The refresh token."`
}

type OAuthAuthorizeRequest struct {
	ResponseType        string `query:"response_type" required:"true" description:"The response type. Must be code."`
	ClientID            string `query:"client_id" required:"true" description:"The client ID of the auth client."`
	RedirectURI         string `query:"redirect_uri" required:"true" description:"The URI to redirect to after authorization. Must be one of the auth client's redirect URIs; for http loopback URIs the port may differ."`
	CodeChallenge       string `query:"code_challenge" required:"true" description:"The PKCE code challenge: 43 base64url characters."`
	CodeChallengeMethod string `query:"code_challenge_method" required:"true" description:"The PKCE code challenge method. Must be S256."`
	State               string `query:"state" description:"An opaque value returned to the redirect URI unchanged."`
	Scope               string `query:"scope" description:"Space-separated scopes."`
	Resource            string `query:"resource" description:"The RFC 8707 resource indicator."`
}

type PostableOAuthToken struct {
	GrantType    string `formData:"grant_type" required:"true" description:"The grant type: authorization_code or refresh_token."`
	Code         string `formData:"code" description:"The auth code. Required for authorization_code."`
	CodeVerifier string `formData:"code_verifier" description:"The PKCE code verifier. Required for authorization_code."`
	RedirectURI  string `formData:"redirect_uri" description:"The redirect URI the code was issued for. Required for authorization_code."`
	RefreshToken string `formData:"refresh_token" description:"The refresh token. Required for refresh_token."`
	ClientID     string `formData:"client_id" required:"true" description:"The client ID of the auth client."`
}

type PostableOAuthRevocation struct {
	Token         string `formData:"token" required:"true" description:"The access or refresh token to revoke."`
	TokenTypeHint string `formData:"token_type_hint" description:"The type of the token: access_token or refresh_token."`
	ClientID      string `formData:"client_id" required:"true" description:"The client ID of the auth client the token was issued to."`
}

// NewOAuthServerMetadata builds RFC 8414 metadata rooted at externalURL, including its path prefix.
func NewOAuthServerMetadata(externalURL *url.URL) *OAuthServerMetadata {
	return &OAuthServerMetadata{
		Issuer:                                 strings.TrimSuffix(externalURL.String(), "/"),
		AuthorizationEndpoint:                  externalURL.JoinPath("oauth", "authorize").String(),
		TokenEndpoint:                          externalURL.JoinPath("oauth", "token").String(),
		RevocationEndpoint:                     externalURL.JoinPath("oauth", "revoke").String(),
		ResponseTypesSupported:                 []string{OAuthResponseTypeCode},
		GrantTypesSupported:                    []AuthClientGrantType{AuthClientGrantTypeAuthorizationCode, AuthClientGrantTypeRefreshToken},
		CodeChallengeMethodsSupported:          []string{OAuthCodeChallengeMethodS256},
		TokenEndpointAuthMethodsSupported:      []string{OAuthAuthMethodNone},
		RevocationEndpointAuthMethodsSupported: []string{OAuthAuthMethodNone},
	}
}

func NewOAuthTokenFromToken(token *Token, rotationInterval time.Duration) *OAuthToken {
	return &OAuthToken{
		AccessToken:  token.AccessToken,
		TokenType:    OAuthTokenTypeBearer,
		ExpiresIn:    token.ExpiresIn(rotationInterval),
		RefreshToken: token.RefreshToken,
	}
}

func NewOAuthAuthorizeRequestFromValues(values url.Values) *OAuthAuthorizeRequest {
	return &OAuthAuthorizeRequest{
		ResponseType:        values.Get("response_type"),
		ClientID:            values.Get("client_id"),
		RedirectURI:         values.Get("redirect_uri"),
		CodeChallenge:       values.Get("code_challenge"),
		CodeChallengeMethod: values.Get("code_challenge_method"),
		State:               values.Get("state"),
		Scope:               values.Get("scope"),
		Resource:            values.Get("resource"),
	}
}

// NewPostableOAuthTokenFromValues checks the grant type and that its parameters are present (RFC 6749 §5.2).
func NewPostableOAuthTokenFromValues(values url.Values) (*PostableOAuthToken, error) {
	postable := &PostableOAuthToken{
		GrantType:    values.Get("grant_type"),
		Code:         values.Get("code"),
		CodeVerifier: values.Get("code_verifier"),
		RedirectURI:  values.Get("redirect_uri"),
		RefreshToken: values.Get("refresh_token"),
		ClientID:     values.Get("client_id"),
	}

	var required [][2]string

	switch postable.GrantType {
	case "":
		return nil, NewOAuthError(http.StatusBadRequest, OAuthErrorCodeInvalidRequest, "grant_type is required")
	case AuthClientGrantTypeAuthorizationCode.StringValue():
		required = [][2]string{{"code", postable.Code}, {"redirect_uri", postable.RedirectURI}, {"client_id", postable.ClientID}, {"code_verifier", postable.CodeVerifier}}
	case AuthClientGrantTypeRefreshToken.StringValue():
		required = [][2]string{{"refresh_token", postable.RefreshToken}, {"client_id", postable.ClientID}}
	default:
		return nil, NewOAuthError(http.StatusBadRequest, OAuthErrorCodeUnsupportedGrantType, "grant_type must be authorization_code or refresh_token")
	}

	for _, param := range required {
		if param[1] == "" {
			return nil, NewOAuthError(http.StatusBadRequest, OAuthErrorCodeInvalidRequest, param[0]+" is required")
		}
	}

	return postable, nil
}

func NewPostableOAuthRevocationFromValues(values url.Values) (*PostableOAuthRevocation, error) {
	postable := &PostableOAuthRevocation{
		Token:         values.Get("token"),
		TokenTypeHint: values.Get("token_type_hint"),
		ClientID:      values.Get("client_id"),
	}

	if postable.Token == "" {
		return nil, NewOAuthError(http.StatusBadRequest, OAuthErrorCodeInvalidRequest, "token is required")
	}

	if postable.ClientID == "" {
		return nil, NewOAuthError(http.StatusBadRequest, OAuthErrorCodeInvalidRequest, "client_id is required")
	}

	return postable, nil
}
