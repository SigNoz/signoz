package authtypes

import (
	"net/http"
	"net/url"

	"github.com/SigNoz/signoz/pkg/valuer"
)

var (
	OAuthErrorCodeInvalidRequest          = OAuthErrorCode{valuer.NewString("invalid_request")}
	OAuthErrorCodeInvalidClient           = OAuthErrorCode{valuer.NewString("invalid_client")}
	OAuthErrorCodeInvalidGrant            = OAuthErrorCode{valuer.NewString("invalid_grant")}
	OAuthErrorCodeUnauthorizedClient      = OAuthErrorCode{valuer.NewString("unauthorized_client")}
	OAuthErrorCodeUnsupportedGrantType    = OAuthErrorCode{valuer.NewString("unsupported_grant_type")}
	OAuthErrorCodeUnsupportedResponseType = OAuthErrorCode{valuer.NewString("unsupported_response_type")}
	OAuthErrorCodeServerError             = OAuthErrorCode{valuer.NewString("server_error")}
	OAuthErrorCodeAccessDenied            = OAuthErrorCode{valuer.NewString("access_denied")}
)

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
		OAuthErrorCodeAccessDenied,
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
