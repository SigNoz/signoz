package authtypes

import (
	"maps"
	"net/http"
	"net/url"
	"testing"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestNewOAuthServerMetadata(t *testing.T) {
	testCases := []struct {
		name                          string
		externalURL                   string
		expectedIssuer                string
		expectedAuthorizationEndpoint string
		expectedTokenEndpoint         string
		expectedRevocationEndpoint    string
	}{
		{
			name:                          "NoPath",
			externalURL:                   "https://signoz.example.com",
			expectedIssuer:                "https://signoz.example.com",
			expectedAuthorizationEndpoint: "https://signoz.example.com/oauth/authorize",
			expectedTokenEndpoint:         "https://signoz.example.com/oauth/token",
			expectedRevocationEndpoint:    "https://signoz.example.com/oauth/revoke",
		},
		{
			name:                          "TrailingSlash",
			externalURL:                   "https://signoz.example.com/",
			expectedIssuer:                "https://signoz.example.com",
			expectedAuthorizationEndpoint: "https://signoz.example.com/oauth/authorize",
			expectedTokenEndpoint:         "https://signoz.example.com/oauth/token",
			expectedRevocationEndpoint:    "https://signoz.example.com/oauth/revoke",
		},
		{
			name:                          "PathPrefix",
			externalURL:                   "https://example.com/signoz",
			expectedIssuer:                "https://example.com/signoz",
			expectedAuthorizationEndpoint: "https://example.com/signoz/oauth/authorize",
			expectedTokenEndpoint:         "https://example.com/signoz/oauth/token",
			expectedRevocationEndpoint:    "https://example.com/signoz/oauth/revoke",
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			externalURL, err := url.Parse(testCase.externalURL)
			require.NoError(t, err)

			metadata := NewOAuthServerMetadata(externalURL)

			assert.Equal(t, testCase.expectedIssuer, metadata.Issuer)
			assert.Equal(t, testCase.expectedAuthorizationEndpoint, metadata.AuthorizationEndpoint)
			assert.Equal(t, testCase.expectedTokenEndpoint, metadata.TokenEndpoint)
			assert.Equal(t, testCase.expectedRevocationEndpoint, metadata.RevocationEndpoint)
			assert.Equal(t, []string{OAuthResponseTypeCode}, metadata.ResponseTypesSupported)
			assert.Equal(t, []AuthClientGrantType{AuthClientGrantTypeAuthorizationCode, AuthClientGrantTypeRefreshToken}, metadata.GrantTypesSupported)
			assert.Equal(t, []string{OAuthCodeChallengeMethodS256}, metadata.CodeChallengeMethodsSupported)
			assert.Equal(t, []string{OAuthAuthMethodNone}, metadata.TokenEndpointAuthMethodsSupported)
			assert.Equal(t, []string{OAuthAuthMethodNone}, metadata.RevocationEndpointAuthMethodsSupported)
		})
	}
}

func TestNewPostableOAuthTokenFromValues(t *testing.T) {
	authorizationCode := url.Values{
		"grant_type":    {"authorization_code"},
		"code":          {"code"},
		"redirect_uri":  {"https://example.com/callback"},
		"client_id":     {"lens.signozauthclient.com"},
		"code_verifier": {"verifier"},
	}
	refreshToken := url.Values{
		"grant_type":    {"refresh_token"},
		"refresh_token": {"refresh"},
		"client_id":     {"lens.signozauthclient.com"},
	}

	testCases := []struct {
		name                string
		values              url.Values
		without             string
		expectedCode        OAuthErrorCode
		expectedDescription string
	}{
		{name: "AuthorizationCode", values: authorizationCode},
		{name: "RefreshToken", values: refreshToken},
		{name: "MissingGrantType_Error", values: url.Values{}, expectedCode: OAuthErrorCodeInvalidRequest, expectedDescription: "grant_type is required"},
		{name: "UnsupportedGrantType_Error", values: url.Values{"grant_type": {"password"}}, expectedCode: OAuthErrorCodeUnsupportedGrantType, expectedDescription: "grant_type must be authorization_code or refresh_token"},
		{name: "AuthorizationCodeMissingCode_Error", values: authorizationCode, without: "code", expectedCode: OAuthErrorCodeInvalidRequest, expectedDescription: "code is required"},
		{name: "AuthorizationCodeMissingRedirectURI_Error", values: authorizationCode, without: "redirect_uri", expectedCode: OAuthErrorCodeInvalidRequest, expectedDescription: "redirect_uri is required"},
		{name: "AuthorizationCodeMissingClientID_Error", values: authorizationCode, without: "client_id", expectedCode: OAuthErrorCodeInvalidRequest, expectedDescription: "client_id is required"},
		{name: "AuthorizationCodeMissingCodeVerifier_Error", values: authorizationCode, without: "code_verifier", expectedCode: OAuthErrorCodeInvalidRequest, expectedDescription: "code_verifier is required"},
		{name: "RefreshTokenMissingRefreshToken_Error", values: refreshToken, without: "refresh_token", expectedCode: OAuthErrorCodeInvalidRequest, expectedDescription: "refresh_token is required"},
		{name: "RefreshTokenMissingClientID_Error", values: refreshToken, without: "client_id", expectedCode: OAuthErrorCodeInvalidRequest, expectedDescription: "client_id is required"},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			values := maps.Clone(testCase.values)
			values.Del(testCase.without)

			postable, err := NewPostableOAuthTokenFromValues(values)

			if testCase.expectedDescription == "" {
				require.NoError(t, err)
				assert.Equal(t, values.Get("grant_type"), postable.GrantType)
				assert.Equal(t, values.Get("code"), postable.Code)
				assert.Equal(t, values.Get("code_verifier"), postable.CodeVerifier)
				assert.Equal(t, values.Get("redirect_uri"), postable.RedirectURI)
				assert.Equal(t, values.Get("refresh_token"), postable.RefreshToken)
				assert.Equal(t, values.Get("client_id"), postable.ClientID)
				return
			}

			oauthErr := new(OAuthError)
			require.True(t, errors.As(err, &oauthErr))
			assert.Nil(t, postable)
			assert.Equal(t, http.StatusBadRequest, oauthErr.StatusCode)
			assert.Equal(t, testCase.expectedCode, oauthErr.Code)
			assert.Equal(t, testCase.expectedDescription, oauthErr.Description)
			assert.Empty(t, oauthErr.RedirectURI)
		})
	}
}

func TestNewPostableOAuthRevocationFromValues(t *testing.T) {
	testCases := []struct {
		name          string
		values        url.Values
		expectedError string
	}{
		{name: "WithoutHint", values: url.Values{"token": {"token"}, "client_id": {"lens.signozauthclient.com"}}},
		{name: "WithHint", values: url.Values{"token": {"token"}, "token_type_hint": {"refresh_token"}, "client_id": {"lens.signozauthclient.com"}}},
		{name: "MissingToken_Error", values: url.Values{"client_id": {"lens.signozauthclient.com"}}, expectedError: "token is required"},
		{name: "MissingClientID_Error", values: url.Values{"token": {"token"}}, expectedError: "client_id is required"},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			postable, err := NewPostableOAuthRevocationFromValues(testCase.values)

			if testCase.expectedError == "" {
				require.NoError(t, err)
				assert.Equal(t, testCase.values.Get("token"), postable.Token)
				assert.Equal(t, testCase.values.Get("token_type_hint"), postable.TokenTypeHint)
				assert.Equal(t, testCase.values.Get("client_id"), postable.ClientID)
				return
			}

			oauthErr := new(OAuthError)
			require.True(t, errors.As(err, &oauthErr))
			assert.Nil(t, postable)
			assert.Equal(t, http.StatusBadRequest, oauthErr.StatusCode)
			assert.Equal(t, OAuthErrorCodeInvalidRequest, oauthErr.Code)
			assert.Equal(t, testCase.expectedError, oauthErr.Description)
		})
	}
}
