package authtypes

import (
	"testing"

	"github.com/stretchr/testify/assert"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/valuer"
)

func TestClaimsErrIfCannotConsent(t *testing.T) {
	userID, serviceAccountID, orgID := valuer.GenerateUUID(), valuer.GenerateUUID(), valuer.GenerateUUID()
	authClientID := valuer.GenerateUUID()
	email := valuer.MustNewEmail("user@example.com")

	authClientIdentity := NewPrincipalUserIdentity(userID, orgID, email, IdentNProviderTokenizer)
	authClientIdentity.AuthClientID = &authClientID

	testCases := []struct {
		name                 string
		identity             *Identity
		expectedAuthClientID string
		expectedForbidden    bool
	}{
		{
			name:     "LoginToken",
			identity: NewPrincipalUserIdentity(userID, orgID, email, IdentNProviderTokenizer),
		},
		{
			name:     "Impersonation",
			identity: NewPrincipalUserIdentity(userID, orgID, email, IdentNProviderImpersonation),
		},
		{
			name:                 "AuthClientToken",
			identity:             authClientIdentity,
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
			claims := testCase.identity.ToClaims()
			assert.Equal(t, testCase.expectedAuthClientID, claims.AuthClientID)

			err := claims.ErrIfCannotConsent()
			if testCase.expectedForbidden {
				assert.True(t, errors.Ast(err, errors.TypeForbidden))
				return
			}

			assert.NoError(t, err)
		})
	}
}
