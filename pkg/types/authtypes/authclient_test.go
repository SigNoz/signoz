package authtypes

import (
	"encoding/json"
	"strings"
	"testing"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/valuer"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestNewManagedAuthClient(t *testing.T) {
	orgID := valuer.MustNewUUID("019b8b36-5ca7-7f5d-9a96-d0994f08a2ca")
	redirectURIs := []string{"https://Example.com/callback%2Foauth"}
	grantTypes := []string{AuthClientGrantTypeAuthorizationCode, AuthClientGrantTypeRefreshToken}

	testCases := []struct {
		name       string
		clientName string
	}{
		{name: "Mcp", clientName: "signoz-mcp"},
		{name: "Cli", clientName: "signoz-cli"},
		{name: "Web", clientName: "signoz-web"},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			client, err := NewManagedAuthClient(orgID, testCase.clientName, "SigNoz "+testCase.clientName, redirectURIs, grantTypes, "signozauthclient.com")
			require.NoError(t, err)

			assert.False(t, client.ID.IsZero())
			assert.Equal(t, client.CreatedAt, client.UpdatedAt)
			assert.Equal(t, AuthClientTypeManaged, client.Type)
			assert.Equal(t, testCase.clientName, client.Name)
			assert.Equal(t, "SigNoz "+testCase.clientName, client.DisplayName)
			assert.Equal(t, testCase.clientName+".signozauthclient.com", client.ClientID)
			assert.Equal(t, redirectURIs, client.RedirectURIs)
			assert.Equal(t, grantTypes, client.GrantTypes)
			require.NotNil(t, client.ConsentRequired)
			assert.True(t, *client.ConsentRequired)
			require.NotNil(t, client.Enabled)
			assert.False(t, *client.Enabled)
			assert.Equal(t, orgID, client.OrgID)
		})
	}
}

func TestNewManagedAuthClientRejectsInvalidInput(t *testing.T) {
	orgID := valuer.MustNewUUID("019b8b36-5ca7-7f5d-9a96-d0994f08a2ca")

	testCases := []struct {
		name            string
		clientName      string
		displayName     string
		grantTypes      []string
		domain          string
		expectedMessage string
	}{
		{
			name:            "EmptyName",
			clientName:      "",
			displayName:     "SigNoz",
			grantTypes:      []string{AuthClientGrantTypeAuthorizationCode},
			domain:          "signozauthclient.com",
			expectedMessage: "name",
		},
		{
			name:            "UppercaseName",
			clientName:      "SIGNOZ-MCP",
			displayName:     "SigNoz",
			grantTypes:      []string{AuthClientGrantTypeAuthorizationCode},
			domain:          "signozauthclient.com",
			expectedMessage: "name",
		},
		{
			name:            "UnprefixedName",
			clientName:      "lens",
			displayName:     "SigNoz",
			grantTypes:      []string{AuthClientGrantTypeAuthorizationCode},
			domain:          "signozauthclient.com",
			expectedMessage: "must start with",
		},
		{
			name:            "BlankDisplayName",
			clientName:      "signoz-mcp",
			displayName:     " \t",
			grantTypes:      []string{AuthClientGrantTypeAuthorizationCode},
			domain:          "signozauthclient.com",
			expectedMessage: "displayName is required",
		},
		{
			name:            "EmptyGrantTypes",
			clientName:      "signoz-mcp",
			displayName:     "SigNoz",
			grantTypes:      nil,
			domain:          "signozauthclient.com",
			expectedMessage: "at least 1 grant type",
		},
		{
			name:            "UnknownGrantType",
			clientName:      "signoz-mcp",
			displayName:     "SigNoz",
			grantTypes:      []string{"client_credentials"},
			domain:          "signozauthclient.com",
			expectedMessage: "grant type",
		},
		{
			name:            "EmptyDomain",
			clientName:      "signoz-mcp",
			displayName:     "SigNoz",
			grantTypes:      []string{AuthClientGrantTypeAuthorizationCode},
			domain:          "",
			expectedMessage: "domain",
		},
		{
			name:            "MalformedDomain",
			clientName:      "signoz-mcp",
			displayName:     "SigNoz",
			grantTypes:      []string{AuthClientGrantTypeAuthorizationCode},
			domain:          "invalid_domain",
			expectedMessage: "domain",
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			client, err := NewManagedAuthClient(orgID, testCase.clientName, testCase.displayName, []string{"/callback"}, testCase.grantTypes, testCase.domain)
			require.Error(t, err)

			assert.Nil(t, client)
			assert.True(t, errors.Ast(err, errors.TypeInvalidInput))
			assert.True(t, errors.Asc(err, ErrCodeAuthClientInvalidInput))
			assert.Contains(t, err.Error(), testCase.expectedMessage)
		})
	}
}

func TestNewCustomAuthClient(t *testing.T) {
	orgID := valuer.MustNewUUID("019b8b36-5ca7-7f5d-9a96-d0994f08a2ca")
	postable := &PostableAuthClient{
		Name:         "lens",
		DisplayName:  "Lens",
		RedirectURIs: []string{"https://Example.com/callback%2Foauth"},
		GrantTypes:   []string{AuthClientGrantTypeRefreshToken},
	}

	client, err := NewCustomAuthClient(orgID, postable, "signozauthclient.com")
	require.NoError(t, err)

	assert.Equal(t, AuthClientTypeCustom, client.Type)
	assert.Equal(t, postable.Name, client.Name)
	assert.Equal(t, postable.DisplayName, client.DisplayName)
	assert.Regexp(t, "^"+strings.ReplaceAll(orgID.String(), "-", "")+`-lens-[0-9a-f]{16}\.signozauthclient\.com$`, client.ClientID)
	assert.Equal(t, postable.RedirectURIs, client.RedirectURIs)
	assert.Equal(t, postable.GrantTypes, client.GrantTypes)
	require.NotNil(t, client.ConsentRequired)
	assert.True(t, *client.ConsentRequired)
	require.NotNil(t, client.Enabled)
	assert.False(t, *client.Enabled)
	assert.Equal(t, orgID, client.OrgID)

	other, err := NewCustomAuthClient(orgID, postable, "signozauthclient.com")
	require.NoError(t, err)

	assert.NotEqual(t, client.ClientID, other.ClientID)
}

func TestNewCustomAuthClientRejectsInvalidInput(t *testing.T) {
	orgID := valuer.MustNewUUID("019b8b36-5ca7-7f5d-9a96-d0994f08a2ca")

	testCases := []struct {
		name            string
		postable        *PostableAuthClient
		domain          string
		expectedMessage string
	}{
		{
			name:            "NilRequest",
			postable:        nil,
			domain:          "signozauthclient.com",
			expectedMessage: "request is required",
		},
		{
			name: "ReservedPrefix",
			postable: &PostableAuthClient{
				Name:         "signoz-lens",
				DisplayName:  "MCP",
				RedirectURIs: []string{"/callback"},
				GrantTypes:   []string{AuthClientGrantTypeAuthorizationCode},
			},
			domain:          "signozauthclient.com",
			expectedMessage: "reserved",
		},
		{
			name: "InvalidName",
			postable: &PostableAuthClient{
				Name:         "Lens",
				DisplayName:  "Lens",
				RedirectURIs: []string{"/callback"},
				GrantTypes:   []string{AuthClientGrantTypeAuthorizationCode},
			},
			domain:          "signozauthclient.com",
			expectedMessage: "name",
		},
		{
			name: "BlankDisplayName",
			postable: &PostableAuthClient{
				Name:         "lens",
				DisplayName:  " ",
				RedirectURIs: []string{"/callback"},
				GrantTypes:   []string{AuthClientGrantTypeAuthorizationCode},
			},
			domain:          "signozauthclient.com",
			expectedMessage: "displayName",
		},
		{
			name: "EmptyGrantTypes",
			postable: &PostableAuthClient{
				Name:         "lens",
				DisplayName:  "Lens",
				RedirectURIs: []string{"/callback"},
				GrantTypes:   nil,
			},
			domain:          "signozauthclient.com",
			expectedMessage: "grantTypes",
		},
		{
			name: "UnknownGrantType",
			postable: &PostableAuthClient{
				Name:         "lens",
				DisplayName:  "Lens",
				RedirectURIs: []string{"/callback"},
				GrantTypes:   []string{"password"},
			},
			domain:          "signozauthclient.com",
			expectedMessage: "grant type",
		},
		{
			name: "InvalidDomain",
			postable: &PostableAuthClient{
				Name:         "lens",
				DisplayName:  "Lens",
				RedirectURIs: []string{"/callback"},
				GrantTypes:   []string{AuthClientGrantTypeAuthorizationCode},
			},
			domain:          "invalid_domain",
			expectedMessage: "domain",
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			client, err := NewCustomAuthClient(orgID, testCase.postable, testCase.domain)
			require.Error(t, err)

			assert.Nil(t, client)
			assert.True(t, errors.Ast(err, errors.TypeInvalidInput))
			assert.True(t, errors.Asc(err, ErrCodeAuthClientInvalidInput))
			assert.Contains(t, err.Error(), testCase.expectedMessage)
		})
	}
}

func TestAuthClientErrIfManaged(t *testing.T) {
	testCases := []struct {
		name          string
		client        *AuthClient
		expectedError bool
	}{
		{name: "Managed_Error", client: &AuthClient{Type: AuthClientTypeManaged, Name: "signoz-mcp"}, expectedError: true},
		{name: "Custom_NoError", client: &AuthClient{Type: AuthClientTypeCustom, Name: "lens"}, expectedError: false},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			err := testCase.client.ErrIfManaged()
			if !testCase.expectedError {
				assert.NoError(t, err)
				return
			}

			require.Error(t, err)
			assert.True(t, errors.Ast(err, errors.TypeUnsupported))
			assert.True(t, errors.Asc(err, ErrCodeAuthClientUnsupported))
		})
	}
}

func TestAuthClientJSON(t *testing.T) {
	orgID := valuer.MustNewUUID("019b8b36-5ca7-7f5d-9a96-d0994f08a2ca")
	client, err := NewManagedAuthClient(orgID, "signoz-mcp", "SigNoz MCP", []string{"https://example.com/callback"}, []string{AuthClientGrantTypeAuthorizationCode}, "signozauthclient.com")
	require.NoError(t, err)

	data, err := json.Marshal(client)
	require.NoError(t, err)

	var payload map[string]any
	require.NoError(t, json.Unmarshal(data, &payload))

	assert.Len(t, payload, 12)
	assert.Equal(t, client.ID.String(), payload["id"])
	assert.Equal(t, "managed", payload["type"])
	assert.Equal(t, "signoz-mcp", payload["name"])
	assert.Equal(t, "SigNoz MCP", payload["displayName"])
	assert.Equal(t, "signoz-mcp.signozauthclient.com", payload["clientId"])
	assert.Equal(t, []any{"https://example.com/callback"}, payload["redirectUris"])
	assert.Equal(t, []any{AuthClientGrantTypeAuthorizationCode}, payload["grantTypes"])
	assert.Equal(t, true, payload["consentRequired"])
	assert.Equal(t, false, payload["enabled"])
	assert.Equal(t, orgID.String(), payload["orgId"])
}

func TestAuthClientRequestJSONFields(t *testing.T) {
	postable := new(PostableAuthClient)
	err := json.Unmarshal([]byte(`{"name":"lens","displayName":"Lens","redirectUris":["https://example.com/callback"],"grantTypes":["authorization_code"],"type":"managed","clientId":"attacker","orgId":"attacker"}`), postable)
	require.NoError(t, err)

	assert.Equal(t, "lens", postable.Name)
	assert.Equal(t, "Lens", postable.DisplayName)

	updatable := new(UpdatableAuthClient)
	err = json.Unmarshal([]byte(`{"enabled":true,"type":"managed","clientId":"attacker","orgId":"attacker"}`), updatable)
	require.NoError(t, err)

	require.NotNil(t, updatable.Enabled)
	assert.True(t, *updatable.Enabled)
	assert.Nil(t, updatable.DisplayName)
	assert.Nil(t, updatable.RedirectURIs)
	assert.Nil(t, updatable.GrantTypes)
}
