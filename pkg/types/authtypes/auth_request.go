package authtypes

import (
	"encoding/json"
	"net/url"
	"strings"
	"time"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/types/cachetypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

const AuthRequestTTL = 10 * time.Minute

var (
	ErrCodeAuthRequestNotFound           = errors.MustNewCode("auth_request_not_found")
	ErrCodeAuthRequestInvalidRedirectURI = errors.MustNewCode("auth_request_invalid_redirect_uri")
)

var _ cachetypes.Cacheable = (*AuthRequest)(nil)

type AuthRequest struct {
	ID                  valuer.UUID           `json:"id"`
	ClientID            string                `json:"clientId"`
	RedirectURI         AuthClientRedirectURI `json:"redirectUri"`
	Scopes              []string              `json:"scopes"`
	State               string                `json:"state"`
	Resource            string                `json:"resource"`
	CodeChallenge       string                `json:"codeChallenge"`
	CodeChallengeMethod string                `json:"codeChallengeMethod"`
	ExpiresAt           time.Time             `json:"expiresAt"`
	CreatedAt           time.Time             `json:"createdAt"`
}

type GettableAuthRequest struct {
	ID          valuer.UUID                    `json:"id" required:"true" description:"The ID of the auth request."`
	RedirectURI AuthClientRedirectURI          `json:"redirectURI" required:"true" description:"The redirect URI the auth client sent in the auth request."`
	ExpiresAt   time.Time                      `json:"expiresAt" required:"true" description:"When the auth request expires."`
	AuthClient  *GettableAuthRequestAuthClient `json:"authClient" required:"true" description:"The auth client asking for access."`
}

type GettableAuthRequestAuthClient struct {
	ClientID        string         `json:"clientId" required:"true" description:"The OAuth client ID of the auth client."`
	DisplayName     string         `json:"displayName" required:"true" description:"The human-readable name of the auth client."`
	Type            AuthClientType `json:"type" required:"true" description:"managed for auth clients SigNoz provisions; custom for auth clients created by an admin."`
	ConsentRequired bool           `json:"consentRequired" required:"true" description:"Whether the user must approve the auth client before it gets access."`
}

type GettableAuthRequestRedirect struct {
	RedirectURL string `json:"redirectURL" required:"true" description:"The URL to send the user back to the auth client."`
}

// NewAuthRequest returns errors that redirect to redirectURI: check it against the client first.
func NewAuthRequest(request *OAuthAuthorizeRequest, redirectURI AuthClientRedirectURI) (*AuthRequest, error) {
	if request.ResponseType == "" {
		return nil, NewOAuthRedirectError(redirectURI.String(), request.State, OAuthErrorCodeInvalidRequest, "response_type is required")
	}

	if request.ResponseType != OAuthResponseTypeCode {
		return nil, NewOAuthRedirectError(redirectURI.String(), request.State, OAuthErrorCodeUnsupportedResponseType, "response_type must be code")
	}

	if request.CodeChallengeMethod != OAuthCodeChallengeMethodS256 {
		return nil, NewOAuthRedirectError(redirectURI.String(), request.State, OAuthErrorCodeInvalidRequest, "code_challenge_method must be S256")
	}

	if !oauthCodeChallengeRegex.MatchString(request.CodeChallenge) {
		return nil, NewOAuthRedirectError(redirectURI.String(), request.State, OAuthErrorCodeInvalidRequest, "code_challenge must be 43 base64url characters")
	}

	now := time.Now()

	return &AuthRequest{
		ID:                  valuer.GenerateUUID(),
		ClientID:            request.ClientID,
		RedirectURI:         redirectURI,
		Scopes:              strings.Fields(request.Scope),
		State:               request.State,
		Resource:            request.Resource,
		CodeChallenge:       request.CodeChallenge,
		CodeChallengeMethod: OAuthCodeChallengeMethodS256,
		ExpiresAt:           now.Add(AuthRequestTTL),
		CreatedAt:           now,
	}, nil
}

func NewGettableAuthRequest(request *AuthRequest, client *AuthClient) *GettableAuthRequest {
	return &GettableAuthRequest{
		ID:          request.ID,
		RedirectURI: request.RedirectURI,
		ExpiresAt:   request.ExpiresAt,
		AuthClient:  &GettableAuthRequestAuthClient{ClientID: client.ClientID, DisplayName: client.DisplayName, Type: client.Type, ConsentRequired: client.ConsentRequired},
	}
}

func NewGettableAuthRequestRedirect(redirectURL *url.URL) *GettableAuthRequestRedirect {
	return &GettableAuthRequestRedirect{RedirectURL: redirectURL.String()}
}

func ErrAuthRequestNotFound(id valuer.UUID) error {
	return errors.Newf(errors.TypeNotFound, ErrCodeAuthRequestNotFound, "auth request %s does not exist", id.StringValue())
}

func (request *AuthRequest) IsExpired() bool {
	return time.Now().After(request.ExpiresAt)
}

// ApprovedRedirectURL returns RedirectURI with code and state added to its query (RFC 6749 §4.1.2).
func (request *AuthRequest) ApprovedRedirectURL(code string) (*url.URL, error) {
	return request.redirectURL(url.Values{"code": {code}})
}

// DeniedRedirectURL returns RedirectURI with error=access_denied and state added to its query (RFC 6749 §4.1.2.1).
func (request *AuthRequest) DeniedRedirectURL() (*url.URL, error) {
	return request.redirectURL(url.Values{"error": {OAuthErrorCodeAccessDenied.StringValue()}})
}

func (request AuthRequest) MarshalBinary() ([]byte, error) {
	return json.Marshal(request)
}

func (request *AuthRequest) UnmarshalBinary(data []byte) error {
	return json.Unmarshal(data, request)
}

func (request *AuthRequest) redirectURL(values url.Values) (*url.URL, error) {
	redirectURL, err := url.Parse(request.RedirectURI.String())
	if err != nil {
		return nil, errors.Wrapf(err, errors.TypeInternal, ErrCodeAuthRequestInvalidRedirectURI, "invalid redirect uri %q", request.RedirectURI)
	}

	query := redirectURL.Query()
	for key, value := range values {
		query[key] = value
	}

	if request.State != "" {
		query.Set("state", request.State)
	}

	redirectURL.RawQuery = query.Encode()
	return redirectURL, nil
}
