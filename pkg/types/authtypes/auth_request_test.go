package authtypes

import (
	"net/http"
	"strings"
	"testing"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestNewAuthRequest(t *testing.T) {
	codeChallenge := strings.Repeat("a", 43)

	testCases := []struct {
		name                string
		request             *OAuthAuthorizeRequest
		expectedCode        OAuthErrorCode
		expectedDescription string
	}{
		{
			name:    "Valid",
			request: &OAuthAuthorizeRequest{ResponseType: "code", ClientID: "lens.signozauthclient.com", RedirectURI: "https://example.com/callback", CodeChallenge: codeChallenge, CodeChallengeMethod: "S256", State: "state", Scope: " read  write ", Resource: "https://signoz.example.com"},
		},
		{
			name:                "MissingResponseType_Error",
			request:             &OAuthAuthorizeRequest{ClientID: "lens.signozauthclient.com", RedirectURI: "https://example.com/callback", CodeChallenge: codeChallenge, CodeChallengeMethod: "S256", State: "state"},
			expectedCode:        OAuthErrorCodeInvalidRequest,
			expectedDescription: "response_type is required",
		},
		{
			name:                "TokenResponseType_Error",
			request:             &OAuthAuthorizeRequest{ResponseType: "token", ClientID: "lens.signozauthclient.com", RedirectURI: "https://example.com/callback", CodeChallenge: codeChallenge, CodeChallengeMethod: "S256", State: "state"},
			expectedCode:        OAuthErrorCodeUnsupportedResponseType,
			expectedDescription: "response_type must be code",
		},
		{
			name:                "MissingCodeChallengeMethod_Error",
			request:             &OAuthAuthorizeRequest{ResponseType: "code", ClientID: "lens.signozauthclient.com", RedirectURI: "https://example.com/callback", CodeChallenge: codeChallenge, State: "state"},
			expectedCode:        OAuthErrorCodeInvalidRequest,
			expectedDescription: "code_challenge_method must be S256",
		},
		{
			name:                "PlainCodeChallengeMethod_Error",
			request:             &OAuthAuthorizeRequest{ResponseType: "code", ClientID: "lens.signozauthclient.com", RedirectURI: "https://example.com/callback", CodeChallenge: codeChallenge, CodeChallengeMethod: "plain", State: "state"},
			expectedCode:        OAuthErrorCodeInvalidRequest,
			expectedDescription: "code_challenge_method must be S256",
		},
		{
			name:                "ShortCodeChallenge_Error",
			request:             &OAuthAuthorizeRequest{ResponseType: "code", ClientID: "lens.signozauthclient.com", RedirectURI: "https://example.com/callback", CodeChallenge: strings.Repeat("a", 42), CodeChallengeMethod: "S256", State: "state"},
			expectedCode:        OAuthErrorCodeInvalidRequest,
			expectedDescription: "code_challenge must be 43 base64url characters",
		},
		{
			name:                "LongCodeChallenge_Error",
			request:             &OAuthAuthorizeRequest{ResponseType: "code", ClientID: "lens.signozauthclient.com", RedirectURI: "https://example.com/callback", CodeChallenge: strings.Repeat("a", 44), CodeChallengeMethod: "S256", State: "state"},
			expectedCode:        OAuthErrorCodeInvalidRequest,
			expectedDescription: "code_challenge must be 43 base64url characters",
		},
		{
			name:                "NonBase64URLCodeChallenge_Error",
			request:             &OAuthAuthorizeRequest{ResponseType: "code", ClientID: "lens.signozauthclient.com", RedirectURI: "https://example.com/callback", CodeChallenge: strings.Repeat("a", 42) + "+", CodeChallengeMethod: "S256", State: "state"},
			expectedCode:        OAuthErrorCodeInvalidRequest,
			expectedDescription: "code_challenge must be 43 base64url characters",
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			authRequest, err := NewAuthRequest(testCase.request, MustNewAuthClientRedirectURI(testCase.request.RedirectURI))

			if testCase.expectedDescription == "" {
				require.NoError(t, err)
				assert.False(t, authRequest.ID.IsZero())
				assert.Equal(t, testCase.request.ClientID, authRequest.ClientID)
				assert.Equal(t, testCase.request.RedirectURI, authRequest.RedirectURI.String())
				assert.Equal(t, []string{"read", "write"}, authRequest.Scopes)
				assert.Equal(t, testCase.request.State, authRequest.State)
				assert.Equal(t, testCase.request.Resource, authRequest.Resource)
				assert.Equal(t, testCase.request.CodeChallenge, authRequest.CodeChallenge)
				assert.Equal(t, OAuthCodeChallengeMethodS256, authRequest.CodeChallengeMethod)
				assert.Equal(t, authRequest.CreatedAt.Add(AuthRequestTTL), authRequest.ExpiresAt)
				assert.False(t, authRequest.IsExpired())
				return
			}

			oauthErr := new(OAuthError)
			require.True(t, errors.As(err, &oauthErr))
			assert.Nil(t, authRequest)
			assert.Equal(t, http.StatusFound, oauthErr.StatusCode)
			assert.Equal(t, testCase.expectedCode, oauthErr.Code)
			assert.Equal(t, testCase.expectedDescription, oauthErr.Description)
			assert.Equal(t, testCase.request.RedirectURI, oauthErr.RedirectURI)
			assert.Equal(t, testCase.request.State, oauthErr.State)
		})
	}
}

func TestAuthRequestRedirectURL(t *testing.T) {
	testCases := []struct {
		name             string
		redirectURI      string
		state            string
		expectedApproved string
		expectedDenied   string
	}{
		{
			name:             "WithState",
			redirectURI:      "https://example.com/callback",
			state:            "state",
			expectedApproved: "https://example.com/callback?code=code&state=state",
			expectedDenied:   "https://example.com/callback?error=access_denied&state=state",
		},
		{
			name:             "WithoutState",
			redirectURI:      "https://example.com/callback",
			expectedApproved: "https://example.com/callback?code=code",
			expectedDenied:   "https://example.com/callback?error=access_denied",
		},
		{
			name:             "ExistingQuery",
			redirectURI:      "https://example.com/callback?tenant=acme",
			state:            "state",
			expectedApproved: "https://example.com/callback?code=code&state=state&tenant=acme",
			expectedDenied:   "https://example.com/callback?error=access_denied&state=state&tenant=acme",
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			authRequest := &AuthRequest{RedirectURI: MustNewAuthClientRedirectURI(testCase.redirectURI), State: testCase.state}

			approved, err := authRequest.ApprovedRedirectURL("code")
			require.NoError(t, err)

			denied, err := authRequest.DeniedRedirectURL()
			require.NoError(t, err)

			assert.Equal(t, testCase.expectedApproved, approved.String())
			assert.Equal(t, testCase.expectedDenied, denied.String())
		})
	}
}
