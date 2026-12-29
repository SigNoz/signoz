package authclient

import (
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/SigNoz/signoz/pkg/errors"
)

func TestNewConfig(t *testing.T) {
	config, ok := newConfig().(*Config)
	require.True(t, ok)

	assert.Equal(t, "signozauthclient.com", config.Domain)
	assert.NoError(t, config.Validate())
}

func TestConfigValidate(t *testing.T) {
	testCases := []struct {
		name        string
		domain      string
		expectedErr bool
	}{
		{name: "ValidDomain", domain: "clients.example.com"},
		{name: "EmptyDomain", domain: "", expectedErr: true},
		{name: "MalformedDomain", domain: "not a domain", expectedErr: true},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			config := Config{Domain: testCase.domain}
			err := config.Validate()

			if !testCase.expectedErr {
				assert.NoError(t, err)
				return
			}

			require.Error(t, err)
			assert.True(t, errors.Ast(err, errors.TypeInvalidInput))
			assert.True(t, errors.Asc(err, ErrCodeAuthClientInvalidConfig))
		})
	}
}
