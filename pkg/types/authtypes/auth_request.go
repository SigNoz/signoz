package authtypes

import (
	"encoding/json"
	"net/url"
	"strings"
	"time"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/types"
	"github.com/SigNoz/signoz/pkg/types/cachetypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

const AuthRequestTTL = 10 * time.Minute

var (
	ErrCodeAuthRequestNotFound = errors.MustNewCode("auth_request_not_found")
)

var _ cachetypes.Cacheable = (*AuthRequest)(nil)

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

type GettableAuthRequest struct {
	ClientDisplayName string   `json:"clientDisplayName" required:"true" description:"The human-readable name of the auth client asking for access."`
	RedirectHost      string   `json:"redirectHost" required:"true" description:"The host the user is sent back to after consent."`
	Scopes            []string `json:"scopes" required:"true" description:"The scopes the auth client asks for."`
	Email             string   `json:"email" required:"true" description:"The email of the user granting access."`
	OrgName           string   `json:"orgName" required:"true" description:"The name of the organisation access is granted in."`
}

type GettableAuthRequestRedirect struct {
	RedirectURL string `json:"redirectUrl" required:"true" description:"The URL to send the user back to the auth client."`
}

// NewAuthRequest returns errors that redirect to request.RedirectURI: check it against the client first.
func NewAuthRequest(request *OAuthAuthorizeRequest) (*AuthRequest, error) {
	if request.ResponseType == "" {
		return nil, NewOAuthRedirectError(request.RedirectURI, request.State, OAuthErrorCodeInvalidRequest, "response_type is required")
	}

	if request.ResponseType != OAuthResponseTypeCode {
		return nil, NewOAuthRedirectError(request.RedirectURI, request.State, OAuthErrorCodeUnsupportedResponseType, "response_type must be code")
	}

	if request.CodeChallengeMethod != OAuthCodeChallengeMethodS256 {
		return nil, NewOAuthRedirectError(request.RedirectURI, request.State, OAuthErrorCodeInvalidRequest, "code_challenge_method must be S256")
	}

	if !oauthCodeChallengeRegex.MatchString(request.CodeChallenge) {
		return nil, NewOAuthRedirectError(request.RedirectURI, request.State, OAuthErrorCodeInvalidRequest, "code_challenge must be 43 base64url characters")
	}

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
	}, nil
}

func NewGettableAuthRequest(request *AuthRequest, client *AuthClient, user *types.User, org *types.Organization) (*GettableAuthRequest, error) {
	redirectURL, err := url.Parse(request.RedirectURI)
	if err != nil {
		return nil, errors.Wrapf(err, errors.TypeInternal, errors.CodeInternal, "invalid redirect uri %q", request.RedirectURI)
	}

	return &GettableAuthRequest{
		ClientDisplayName: client.DisplayName,
		RedirectHost:      redirectURL.Host,
		Scopes:            request.Scopes,
		Email:             user.Email.String(),
		OrgName:           org.Name,
	}, nil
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

func (request *AuthRequest) redirectURL(values url.Values) (*url.URL, error) {
	redirectURL, err := url.Parse(request.RedirectURI)
	if err != nil {
		return nil, errors.Wrapf(err, errors.TypeInternal, errors.CodeInternal, "invalid redirect uri %q", request.RedirectURI)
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

func (request AuthRequest) MarshalBinary() ([]byte, error) {
	return json.Marshal(request)
}

func (request *AuthRequest) UnmarshalBinary(data []byte) error {
	return json.Unmarshal(data, request)
}
