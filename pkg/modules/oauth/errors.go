package oauth

import "net/http"

const (
	ErrorInvalidRequest          = "invalid_request"
	ErrorInvalidClient           = "invalid_client"
	ErrorInvalidGrant            = "invalid_grant"
	ErrorUnauthorizedClient      = "unauthorized_client"
	ErrorUnsupportedGrantType    = "unsupported_grant_type"
	ErrorUnsupportedResponseType = "unsupported_response_type"
	ErrorServer                  = "server_error"
)

type Error struct {
	Code        string `json:"error"`
	Description string `json:"error_description"`
	StatusCode  int    `json:"-"`
	RedirectURI string `json:"-"`
	State       string `json:"-"`
	cause       error
}

func NewError(code string, description string, statusCode int) *Error {
	return &Error{Code: code, Description: description, StatusCode: statusCode}
}

func NewServerError(cause error) *Error {
	return &Error{
		Code:        ErrorServer,
		Description: "The authorization server encountered an unexpected condition.",
		StatusCode:  http.StatusInternalServerError,
		cause:       cause,
	}
}

func (err *Error) Error() string {
	return err.Description
}

func (err *Error) Unwrap() error {
	return err.cause
}

func (err *Error) WithRedirect(redirectURI string, state string) *Error {
	err.RedirectURI = redirectURI
	err.State = state
	return err
}
