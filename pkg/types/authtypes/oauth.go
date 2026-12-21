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

// OAuthError is an RFC 6749 error. With a RedirectURI it is sent to the client as a redirect, otherwise as a JSON body.
type OAuthError struct {
	Code        OAuthErrorCode `json:"error"`
	Description string         `json:"error_description,omitempty"`
	StatusCode  int            `json:"-"`
	RedirectURI string         `json:"-"`
	State       string         `json:"-"`
}

type OAuthServerMetadata struct {
	Issuer                                 string                `json:"issuer"`
	AuthorizationEndpoint                  string                `json:"authorization_endpoint"`
	TokenEndpoint                          string                `json:"token_endpoint"`
	RevocationEndpoint                     string                `json:"revocation_endpoint"`
	ResponseTypesSupported                 []string              `json:"response_types_supported"`
	GrantTypesSupported                    []AuthClientGrantType `json:"grant_types_supported"`
	CodeChallengeMethodsSupported          []string              `json:"code_challenge_methods_supported"`
	TokenEndpointAuthMethodsSupported      []string              `json:"token_endpoint_auth_methods_supported"`
	RevocationEndpointAuthMethodsSupported []string              `json:"revocation_endpoint_auth_methods_supported"`
}

type OAuthToken struct {
	AccessToken  string `json:"access_token"`
	TokenType    string `json:"token_type"`
	ExpiresIn    int    `json:"expires_in"`
	RefreshToken string `json:"refresh_token"`
}

type OAuthAuthorizeRequest struct {
	ResponseType        string
	ClientID            string
	RedirectURI         string
	CodeChallenge       string
	CodeChallengeMethod string
	State               string
	Scope               string
	Resource            string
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
func (request *OAuthAuthorizeRequest) Validate() *OAuthError {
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
