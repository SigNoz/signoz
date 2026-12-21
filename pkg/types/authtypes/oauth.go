package authtypes

import (
	"crypto/sha256"
	"crypto/subtle"
	"encoding/hex"
	"encoding/json"
	"net/http"
	"net/url"
	"regexp"
	"strings"
	"time"

	"github.com/SigNoz/signoz/pkg/types/cachetypes"
	"github.com/SigNoz/signoz/pkg/valuer"
	"golang.org/x/oauth2"
)

const (
	AuthRequestTTL = 10 * time.Minute
	AuthCodeTTL    = 5 * time.Minute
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

var (
	// RFC 7636 §4.2: base64url(sha256) without padding is 43 characters.
	oauthCodeChallengeRegex = regexp.MustCompile(`^[A-Za-z0-9_-]{43}$`)
	// RFC 7636 §4.1: 43 to 128 unreserved characters.
	oauthCodeVerifierRegex = regexp.MustCompile(`^[A-Za-z0-9._~-]{43,128}$`)
)

var (
	_ cachetypes.Cacheable = (*AuthRequest)(nil)
	_ cachetypes.Cacheable = (*AuthCode)(nil)
)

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

type AuthRequest struct {
	ID                  valuer.UUID `json:"id"`
	ClientID            string      `json:"clientId"`
	RedirectURI         string      `json:"redirectUri"`
	Scopes              []string    `json:"scopes"`
	State               string      `json:"state"`
	Resource            string      `json:"resource"`
	CodeChallenge       string      `json:"codeChallenge"`
	CodeChallengeMethod string      `json:"codeChallengeMethod"`
	ExpiresAt           time.Time   `json:"expiresAt"`
	CreatedAt           time.Time   `json:"createdAt"`
}

type AuthCode struct {
	ID                  valuer.UUID `json:"id"`
	OrgID               valuer.UUID `json:"orgId"`
	AuthClientID        valuer.UUID `json:"authClientId"`
	UserID              valuer.UUID `json:"userId"`
	ClientID            string      `json:"clientId"`
	RedirectURI         string      `json:"redirectUri"`
	Scopes              []string    `json:"scopes"`
	Resource            string      `json:"resource"`
	CodeChallenge       string      `json:"codeChallenge"`
	CodeChallengeMethod string      `json:"codeChallengeMethod"`
	ExpiresAt           time.Time   `json:"expiresAt"`
	CreatedAt           time.Time   `json:"createdAt"`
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

func NewAuthRequest(request *OAuthAuthorizeRequest) *AuthRequest {
	now := time.Now()

	return &AuthRequest{
		ID:                  valuer.GenerateUUID(),
		ClientID:            request.ClientID,
		RedirectURI:         request.RedirectURI,
		Scopes:              strings.Fields(request.Scope),
		State:               request.State,
		Resource:            request.Resource,
		CodeChallenge:       request.CodeChallenge,
		CodeChallengeMethod: OAuthCodeChallengeMethodS256,
		ExpiresAt:           now.Add(AuthRequestTTL),
		CreatedAt:           now,
	}
}

func AuthRequestCacheKey(id valuer.UUID) string {
	return "auth_request:" + id.StringValue()
}

func (request *AuthRequest) IsExpired() bool {
	return time.Now().After(request.ExpiresAt)
}

func (request AuthRequest) MarshalBinary() ([]byte, error) {
	return json.Marshal(request)
}

func (request *AuthRequest) UnmarshalBinary(data []byte) error {
	return json.Unmarshal(data, request)
}

// AuthCodeCacheKey hashes the code so the raw code is never stored.
func AuthCodeCacheKey(code string) string {
	sum := sha256.Sum256([]byte(code))
	return "auth_code:" + hex.EncodeToString(sum[:])
}

func (code *AuthCode) IsExpired() bool {
	return time.Now().After(code.ExpiresAt)
}

// VerifyCodeVerifier checks an RFC 7636 S256 code verifier in constant time.
func (code *AuthCode) VerifyCodeVerifier(codeVerifier string) bool {
	if code.CodeChallengeMethod != OAuthCodeChallengeMethodS256 || !oauthCodeVerifierRegex.MatchString(codeVerifier) {
		return false
	}

	return subtle.ConstantTimeCompare([]byte(oauth2.S256ChallengeFromVerifier(codeVerifier)), []byte(code.CodeChallenge)) == 1
}

func (code AuthCode) MarshalBinary() ([]byte, error) {
	return json.Marshal(code)
}

func (code *AuthCode) UnmarshalBinary(data []byte) error {
	return json.Unmarshal(data, code)
}
