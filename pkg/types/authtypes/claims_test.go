package authtypes

import (
	"testing"

	"github.com/stretchr/testify/assert"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/valuer"
)

func TestClaimsErrIfNotUserOrIsAuthClient(t *testing.T) {
	userID, serviceAccountID, orgID := valuer.GenerateUUID(), valuer.GenerateUUID(), valuer.GenerateUUID()
	authClientID := valuer.GenerateUUID()
	email := valuer.MustNewEmail("user@example.com")

	testCases := []struct {
		name                 string
		identity             *Identity
		tokenIdentity        *TokenIdentity
		expectedAuthClientID string
		expectedForbidden    bool
	}{
		{
			name:          "LoginToken",
			identity:      NewPrincipalUserIdentity(userID, orgID, email, IdentNProviderTokenizer),
			tokenIdentity: NewTokenIdentity(nil),
		},
		{
			name:     "Impersonation",
			identity: NewPrincipalUserIdentity(userID, orgID, email, IdentNProviderImpersonation),
		},
		{
			name:                 "AuthClientToken",
			identity:             NewPrincipalUserIdentity(userID, orgID, email, IdentNProviderTokenizer),
			tokenIdentity:        NewTokenIdentity(&authClientID),
			expectedAuthClientID: authClientID.String(),
			expectedForbidden:    true,
		},
		{
			name:              "ServiceAccount",
			identity:          NewPrincipalServiceAccountIdentity(serviceAccountID, orgID, email, IdentNProviderAPIKey),
			expectedForbidden: true,
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			claims := NewClaims(testCase.identity, testCase.tokenIdentity)
			assert.Equal(t, testCase.expectedAuthClientID, claims.AuthClientID)

			err := claims.ErrIfNotUserOrIsAuthClient()
			if testCase.expectedForbidden {
				assert.True(t, errors.Ast(err, errors.TypeForbidden))
				return
			}

			assert.NoError(t, err)
		})
	}
}
