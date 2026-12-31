package authtypes

import (
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestOAuthErrorRedirectURL(t *testing.T) {
	testCases := []struct {
		name        string
		err         *OAuthError
		expectedURL string
	}{
		{
			name:        "DescriptionAndState",
			err:         NewOAuthRedirectError("https://example.com/callback", "state", OAuthErrorCodeInvalidRequest, "response_type is required"),
			expectedURL: "https://example.com/callback?error=invalid_request&error_description=response_type+is+required&state=state",
		},
		{
			name:        "NoDescriptionOrState",
			err:         NewOAuthRedirectError("https://example.com/callback", "", OAuthErrorCodeAccessDenied, ""),
			expectedURL: "https://example.com/callback?error=access_denied",
		},
		{
			name:        "ExistingQuery",
			err:         NewOAuthRedirectError("https://example.com/callback?tenant=acme", "state", OAuthErrorCodeUnauthorizedClient, ""),
			expectedURL: "https://example.com/callback?error=unauthorized_client&state=state&tenant=acme",
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			redirectURL, err := testCase.err.RedirectURL()
			require.NoError(t, err)

			assert.Equal(t, testCase.expectedURL, redirectURL)
		})
	}
}
