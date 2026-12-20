package oauth

import (
	"context"
	"net/http"
	"net/url"

	"github.com/SigNoz/signoz/pkg/types/authtypes"
)

type Module interface {
	GetMetadata(context.Context) *AuthorizationServerMetadata
	Authorize(context.Context, url.Values) (string, error)
	CreateToken(context.Context, url.Values) (*TokenResponse, error)
	Revoke(context.Context, string, string) error
}

type Handler interface {
	GetMetadata(http.ResponseWriter, *http.Request)
	Authorize(http.ResponseWriter, *http.Request)
	CreateToken(http.ResponseWriter, *http.Request)
	Revoke(http.ResponseWriter, *http.Request)
}

type AuthorizationServerMetadata struct {
	Issuer                                 string   `json:"issuer"`
	AuthorizationEndpoint                  string   `json:"authorization_endpoint"`
	TokenEndpoint                          string   `json:"token_endpoint"`
	RevocationEndpoint                     string   `json:"revocation_endpoint"`
	ResponseTypesSupported                 []string `json:"response_types_supported"`
	GrantTypesSupported                    []string `json:"grant_types_supported"`
	CodeChallengeMethodsSupported          []string `json:"code_challenge_methods_supported"`
	TokenEndpointAuthMethodsSupported      []string `json:"token_endpoint_auth_methods_supported"`
	RevocationEndpointAuthMethodsSupported []string `json:"revocation_endpoint_auth_methods_supported"`
}

type TokenResponse struct {
	AccessToken  string `json:"access_token"`
	TokenType    string `json:"token_type"`
	ExpiresIn    int    `json:"expires_in"`
	RefreshToken string `json:"refresh_token"`
}

func NewTokenResponse(token *authtypes.Token, expiresIn int) *TokenResponse {
	return &TokenResponse{
		AccessToken:  token.AccessToken,
		TokenType:    "Bearer",
		ExpiresIn:    expiresIn,
		RefreshToken: token.RefreshToken,
	}
}
