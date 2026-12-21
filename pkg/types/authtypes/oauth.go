package authtypes

import (
	"net/http"
	"net/url"
	"regexp"
	"strings"
	"time"

	"github.com/SigNoz/signoz/pkg/valuer"
)

const (
	OAuthResponseTypeCode          = "code"
	OAuthCodeChallengeMethodS256   = "S256"
	OAuthAuthMethodNone            = "none"
	OAuthTokenTypeBearer           = "Bearer"
	OAuthTokenTypeHintRefreshToken = "refresh_token"
)

var (
	OAuthErrorCodeInvalidRequest          = OAuthErrorCode{valuer.NewString("invalid_request")}
	OAuthErrorCodeInvalidClient           = OAuthErrorCode{valuer.NewString("invalid_client")}
	OAuthErrorCodeInvalidGrant            = OAuthErrorCode{valuer.NewString("invalid_grant")}
	OAuthErrorCodeUnauthorizedClient      = OAuthErrorCode{valuer.NewString("unauthorized_client")}
	OAuthErrorCodeUnsupportedGrantType    = OAuthErrorCode{valuer.NewString("unsupported_grant_type")}
	OAuthErrorCodeUnsupportedResponseType = OAuthErrorCode{valuer.NewString("unsupported_response_type")}
	OAuthErrorCodeServerError             = OAuthErrorCode{valuer.NewString("server_error")}
)

// RFC 7636 §4.2: base64url(sha256) without padding is 43 characters.
var oauthCodeChallengeRegex = regexp.MustCompile(`^[A-Za-z0-9_-]{43}$`)

type OAuthErrorCode struct{ valuer.String }

func (OAuthErrorCode) Enum() []any {
	return []any{
		OAuthErrorCodeInvalidRequest,
		OAuthErrorCodeInvalidClient,
		OAuthErrorCodeInvalidGrant,
		OAuthErrorCodeUnauthorizedClient,
		OAuthErrorCodeUnsupportedGrantType,
		OAuthErrorCodeUnsupportedResponseType,
		OAuthErrorCodeServerError,
	}
}

// OAuthError is an RFC 6749 error. With a RedirectURI it is sent to the client as a redirect, otherwise as a JSON body.
type OAuthError struct {
	Code        OAuthErrorCode `json:"error" required:"true" description:"The RFC 6749 error code."`
	Description string         `json:"error_description,omitempty" description:"A human-readable description of the error."`
	StatusCode  int            `json:"-"`
	RedirectURI string         `json:"-"`
	State       string         `json:"-"`
}

type OAuthServerMetadata struct {
	Issuer                                 string                `json:"issuer" required:"true" description:"The issuer identifier: global.external_url."`
	AuthorizationEndpoint                  string                `json:"authorization_endpoint" required:"true" description:"The URL of the authorization endpoint."`
	TokenEndpoint                          string                `json:"token_endpoint" required:"true" description:"The URL of the token endpoint."`
	RevocationEndpoint                     string                `json:"revocation_endpoint" required:"true" description:"The URL of the revocation endpoint."`
	ResponseTypesSupported                 []string              `json:"response_types_supported" required:"true" description:"Always code."`
	GrantTypesSupported                    []AuthClientGrantType `json:"grant_types_supported" required:"true" description:"The supported grant types."`
	CodeChallengeMethodsSupported          []string              `json:"code_challenge_methods_supported" required:"true" description:"Always S256."`
	TokenEndpointAuthMethodsSupported      []string              `json:"token_endpoint_auth_methods_supported" required:"true" description:"Always none: only public clients are supported."`
	RevocationEndpointAuthMethodsSupported []string              `json:"revocation_endpoint_auth_methods_supported" required:"true" description:"Always none: only public clients are supported."`
}

type OAuthToken struct {
	AccessToken  string `json:"access_token" required:"true" description:"The access token."`
	TokenType    string `json:"token_type" required:"true" description:"Always Bearer."`
	ExpiresIn    int    `json:"expires_in" required:"true" description:"The lifetime of the access token in seconds."`
	RefreshToken string `json:"refresh_token" required:"true" description:"The refresh token."`
}

type OAuthAuthorizeRequest struct {
	ResponseType        string `query:"response_type" required:"true" description:"Must be code."`
	ClientID            string `query:"client_id" required:"true" description:"The client ID of an enabled auth client."`
	RedirectURI         string `query:"redirect_uri" required:"true" description:"One of the auth client's redirect URIs, matched exactly."`
	CodeChallenge       string `query:"code_challenge" required:"true" description:"The PKCE code challenge: 43 base64url characters."`
	CodeChallengeMethod string `query:"code_challenge_method" required:"true" description:"Must be S256."`
	State               string `query:"state" description:"An opaque value returned to the redirect URI unchanged."`
	Scope               string `query:"scope" description:"Space-separated scopes."`
	Resource            string `query:"resource" description:"The RFC 8707 resource indicator."`
}

type PostableOAuthToken struct {
	GrantType    string `formData:"grant_type" required:"true" description:"authorization_code or refresh_token."`
	Code         string `formData:"code" description:"The auth code. Required for authorization_code."`
	CodeVerifier string `formData:"code_verifier" description:"The PKCE code verifier. Required for authorization_code."`
	RedirectURI  string `formData:"redirect_uri" description:"The redirect URI the code was issued for. Required for authorization_code."`
	RefreshToken string `formData:"refresh_token" description:"The refresh token. Required for refresh_token."`
	ClientID     string `formData:"client_id" required:"true" description:"The client ID of the auth client."`
}

type PostableOAuthRevocation struct {
	Token         string `formData:"token" required:"true" description:"The access or refresh token to revoke."`
	TokenTypeHint string `formData:"token_type_hint" description:"access_token or refresh_token; the hinted kind is tried first."`
	ClientID      string `formData:"client_id" description:"The client ID of the auth client. Not checked."`
}

func NewOAuthError(statusCode int, code OAuthErrorCode, description string) *OAuthError {
	return &OAuthError{Code: code, Description: description, StatusCode: statusCode}
}

func NewOAuthRedirectError(redirectURI string, state string, code OAuthErrorCode, description string) *OAuthError {
	return &OAuthError{Code: code, Description: description, StatusCode: http.StatusFound, RedirectURI: redirectURI, State: state}
}

func (err *OAuthError) Error() string {
	return err.Code.StringValue() + ": " + err.Description
}

// RedirectURL returns RedirectURI with error, error_description and state added to its query (RFC 6749 §4.1.2.1).
func (err *OAuthError) RedirectURL() (string, error) {
	redirectURL, parseErr := url.Parse(err.RedirectURI)
	if parseErr != nil {
		return "", parseErr
	}

	query := redirectURL.Query()
	query.Set("error", err.Code.StringValue())
	if err.Description != "" {
		query.Set("error_description", err.Description)
	}

	if err.State != "" {
		query.Set("state", err.State)
	}

	redirectURL.RawQuery = query.Encode()
	return redirectURL.String(), nil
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
		ExpiresIn:    int(rotationInterval.Seconds()),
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

// Validate checks everything but the client and redirect URI; its errors redirect to RedirectURI.
func NewPostableOAuthTokenFromValues(values url.Values) *PostableOAuthToken {
	return &PostableOAuthToken{
		GrantType:    values.Get("grant_type"),
		Code:         values.Get("code"),
		CodeVerifier: values.Get("code_verifier"),
		RedirectURI:  values.Get("redirect_uri"),
		RefreshToken: values.Get("refresh_token"),
		ClientID:     values.Get("client_id"),
	}
}

func NewPostableOAuthRevocationFromValues(values url.Values) *PostableOAuthRevocation {
	return &PostableOAuthRevocation{
		Token:         values.Get("token"),
		TokenTypeHint: values.Get("token_type_hint"),
		ClientID:      values.Get("client_id"),
	}
}

// Validate checks the grant type and that its parameters are present (RFC 6749 §5.2).
func (postable *PostableOAuthToken) Validate() *OAuthError {
	var required [][2]string

	switch postable.GrantType {
	case "":
		return NewOAuthError(http.StatusBadRequest, OAuthErrorCodeInvalidRequest, "grant_type is required")
	case AuthClientGrantTypeAuthorizationCode.StringValue():
		required = [][2]string{{"code", postable.Code}, {"redirect_uri", postable.RedirectURI}, {"client_id", postable.ClientID}, {"code_verifier", postable.CodeVerifier}}
	case AuthClientGrantTypeRefreshToken.StringValue():
		required = [][2]string{{"refresh_token", postable.RefreshToken}, {"client_id", postable.ClientID}}
	default:
		return NewOAuthError(http.StatusBadRequest, OAuthErrorCodeUnsupportedGrantType, "grant_type must be authorization_code or refresh_token")
	}

	for _, param := range required {
		if param[1] == "" {
			return NewOAuthError(http.StatusBadRequest, OAuthErrorCodeInvalidRequest, param[0]+" is required")
		}
	}

	return nil
}

func (postable *PostableOAuthRevocation) Validate() *OAuthError {
	if postable.Token == "" {
		return NewOAuthError(http.StatusBadRequest, OAuthErrorCodeInvalidRequest, "token is required")
	}

	return nil
}

func (request *OAuthAuthorizeRequest) Validate() *OAuthError {
	if request.ResponseType == "" {
		return NewOAuthRedirectError(request.RedirectURI, request.State, OAuthErrorCodeInvalidRequest, "response_type is required")
	}

	if request.ResponseType != OAuthResponseTypeCode {
		return NewOAuthRedirectError(request.RedirectURI, request.State, OAuthErrorCodeUnsupportedResponseType, "response_type must be code")
	}

	if request.CodeChallengeMethod != OAuthCodeChallengeMethodS256 {
		return NewOAuthRedirectError(request.RedirectURI, request.State, OAuthErrorCodeInvalidRequest, "code_challenge_method must be S256")
	}

	if !oauthCodeChallengeRegex.MatchString(request.CodeChallenge) {
		return NewOAuthRedirectError(request.RedirectURI, request.State, OAuthErrorCodeInvalidRequest, "code_challenge must be 43 base64url characters")
	}

	return nil
}
