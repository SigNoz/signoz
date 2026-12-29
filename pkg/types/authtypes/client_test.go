package authtypes

import (
	"encoding/json"
	"net/url"
	"slices"
	"strings"
	"testing"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/valuer"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestNewAuthClient(t *testing.T) {
	orgID := valuer.MustNewUUID("019b8b36-5ca7-7f5d-9a96-d0994f08a2ca")

	testCases := []struct {
		name            string
		clientName      string
		displayName     string
		grantTypes      []AuthClientGrantType
		expectedMessage string
	}{
		{name: "Valid", clientName: "lens", displayName: "Lens", grantTypes: []AuthClientGrantType{AuthClientGrantTypeAuthorizationCode, AuthClientGrantTypeRefreshToken}},
		{name: "MaxLengthName", clientName: strings.Repeat("a", 50), displayName: "Lens", grantTypes: []AuthClientGrantType{AuthClientGrantTypeRefreshToken}},
		{name: "EmptyName_Error", clientName: "", displayName: "Lens", grantTypes: []AuthClientGrantType{AuthClientGrantTypeAuthorizationCode}, expectedMessage: "name must contain"},
		{name: "UppercaseName_Error", clientName: "Lens", displayName: "Lens", grantTypes: []AuthClientGrantType{AuthClientGrantTypeAuthorizationCode}, expectedMessage: "name must contain"},
		{name: "DigitInName_Error", clientName: "lens2", displayName: "Lens", grantTypes: []AuthClientGrantType{AuthClientGrantTypeAuthorizationCode}, expectedMessage: "name must contain"},
		{name: "LeadingHyphenName_Error", clientName: "-lens", displayName: "Lens", grantTypes: []AuthClientGrantType{AuthClientGrantTypeAuthorizationCode}, expectedMessage: "name must contain"},
		{name: "TrailingHyphenName_Error", clientName: "lens-", displayName: "Lens", grantTypes: []AuthClientGrantType{AuthClientGrantTypeAuthorizationCode}, expectedMessage: "name must contain"},
		{name: "TooLongName_Error", clientName: strings.Repeat("a", 51), displayName: "Lens", grantTypes: []AuthClientGrantType{AuthClientGrantTypeAuthorizationCode}, expectedMessage: "name must contain"},
		{name: "BlankDisplayName_Error", clientName: "lens", displayName: " \t", grantTypes: []AuthClientGrantType{AuthClientGrantTypeAuthorizationCode}, expectedMessage: "displayName is required"},
		{name: "NoGrantTypes_Error", clientName: "lens", displayName: "Lens", grantTypes: nil, expectedMessage: "at least 1 grant type"},
		{name: "UnknownGrantType_Error", clientName: "lens", displayName: "Lens", grantTypes: []AuthClientGrantType{{valuer.NewString("client_credentials")}}, expectedMessage: "grant type \"client_credentials\" is unsupported"},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			client, err := newAuthClient(testCase.clientName, testCase.displayName, AuthClientTypeCustom, "lens.signozauthclient.com", []AuthClientRedirectURI{MustNewAuthClientRedirectURI("https://example.com/callback")}, testCase.grantTypes, true, false, orgID)

			if testCase.expectedMessage == "" {
				require.NoError(t, err)
				assert.False(t, client.ID.IsZero())
				assert.Equal(t, client.CreatedAt, client.UpdatedAt)
				assert.False(t, client.Enabled)
				return
			}

			require.Error(t, err)
			assert.Nil(t, client)
			assert.True(t, errors.Ast(err, errors.TypeInvalidInput))
			assert.True(t, errors.Asc(err, ErrCodeAuthClientInvalidInput))
			assert.Contains(t, err.Error(), testCase.expectedMessage)
		})
	}
}

func TestNewManagedAuthClient(t *testing.T) {
	orgID := valuer.MustNewUUID("019b8b36-5ca7-7f5d-9a96-d0994f08a2ca")

	testCases := []struct {
		name            string
		clientName      string
		redirectURIs    []string
		consentRequired bool
		expectedError   bool
	}{
		{name: "ConsentRequired", clientName: "signoz-mcp", redirectURIs: []string{"{{.MCPURL}}/oauth/callback"}, consentRequired: true},
		{name: "ConsentNotRequired", clientName: "signoz-web", redirectURIs: []string{"{{.MCPURL}}/oauth/callback"}, consentRequired: false},
		{name: "UnprefixedName_Error", clientName: "lens", redirectURIs: []string{"{{.MCPURL}}/oauth/callback"}, expectedError: true},
		{name: "InvalidName_Error", clientName: "signoz-", redirectURIs: []string{"{{.MCPURL}}/oauth/callback"}, expectedError: true},
		{name: "NoRedirectURIs_Error", clientName: "signoz-mcp", redirectURIs: nil, expectedError: true},
		{name: "DuplicateRedirectURIs_Error", clientName: "signoz-mcp", redirectURIs: []string{"{{.MCPURL}}/oauth/callback", "{{.MCPURL}}/oauth/callback"}, expectedError: true},
		{name: "InvalidRedirectURI_Error", clientName: "signoz-mcp", redirectURIs: []string{"http://example.com/callback"}, expectedError: true},
		{name: "InvalidTemplate_Error", clientName: "signoz-mcp", redirectURIs: []string{"{{.Unknown}}/oauth/callback"}, expectedError: true},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			client, err := NewManagedAuthClient(testCase.clientName, "SigNoz", testCase.redirectURIs, []AuthClientGrantType{AuthClientGrantTypeAuthorizationCode}, "signozauthclient.com", testCase.consentRequired, orgID)

			if testCase.expectedError {
				assert.True(t, errors.Ast(err, errors.TypeInvalidInput))
				return
			}

			require.NoError(t, err)
			assert.Equal(t, AuthClientTypeManaged, client.Type)
			assert.Equal(t, testCase.clientName+".signozauthclient.com", client.ClientID)
			assert.Equal(t, testCase.redirectURIs, client.RedirectURIs)
			assert.Equal(t, testCase.consentRequired, client.ConsentRequired)
		})
	}
}

func TestNewCustomAuthClient(t *testing.T) {
	orgID := valuer.MustNewUUID("019b8b36-5ca7-7f5d-9a96-d0994f08a2ca")

	testCases := []struct {
		name            string
		postable        *PostableAuthClient
		expectedEnabled bool
		expectedMessage string
	}{
		{
			name:            "EnabledOmitted_Enabled",
			postable:        &PostableAuthClient{Name: "lens", DisplayName: "Lens", RedirectURIs: []AuthClientRedirectURI{MustNewAuthClientRedirectURI("https://example.com/callback")}, GrantTypes: []AuthClientGrantType{AuthClientGrantTypeAuthorizationCode}},
			expectedEnabled: true,
		},
		{
			name:            "EnabledFalse_Disabled",
			postable:        &PostableAuthClient{Name: "lens", DisplayName: "Lens", RedirectURIs: []AuthClientRedirectURI{MustNewAuthClientRedirectURI("https://example.com/callback")}, GrantTypes: []AuthClientGrantType{AuthClientGrantTypeAuthorizationCode}, Enabled: new(false)},
			expectedEnabled: false,
		},
		{
			name:            "NilInput_Error",
			postable:        nil,
			expectedMessage: "input is nil",
		},
		{
			name:            "NoRedirectURIs_Error",
			postable:        &PostableAuthClient{Name: "lens", DisplayName: "Lens", RedirectURIs: nil, GrantTypes: []AuthClientGrantType{AuthClientGrantTypeAuthorizationCode}},
			expectedMessage: "at least 1 URI",
		},
		{
			name:            "ReservedPrefix_Error",
			postable:        &PostableAuthClient{Name: "signozlens", DisplayName: "Lens", RedirectURIs: []AuthClientRedirectURI{MustNewAuthClientRedirectURI("https://example.com/callback")}, GrantTypes: []AuthClientGrantType{AuthClientGrantTypeAuthorizationCode}},
			expectedMessage: "reserved",
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			client, err := NewCustomAuthClient(orgID, testCase.postable, "signozauthclient.com")

			if testCase.expectedMessage != "" {
				require.Error(t, err)
				assert.True(t, errors.Ast(err, errors.TypeInvalidInput))
				assert.Contains(t, err.Error(), testCase.expectedMessage)
				return
			}

			require.NoError(t, err)
			assert.Equal(t, AuthClientTypeCustom, client.Type)
			assert.Regexp(t, "^"+strings.ReplaceAll(orgID.String(), "-", "")+`-lens-[0-9a-f]{16}\.signozauthclient\.com$`, client.ClientID)
			assert.True(t, client.ConsentRequired)
			assert.Equal(t, testCase.expectedEnabled, client.Enabled)

			other, err := NewCustomAuthClient(orgID, testCase.postable, "signozauthclient.com")
			require.NoError(t, err)
			assert.NotEqual(t, client.ClientID, other.ClientID)
		})
	}
}

func TestAuthClientCreateGetRoundTrip(t *testing.T) {
	orgID := valuer.MustNewUUID("019b8b36-5ca7-7f5d-9a96-d0994f08a2ca")

	testCases := []struct {
		name string
		body string
	}{
		{
			name: "SingleValues",
			body: `{"name":"lens","displayName":"Lens","redirectUris":["https://example.com/callback"],"grantTypes":["authorization_code"],"enabled":false}`,
		},
		{
			name: "MultipleValues",
			body: `{"name":"lens","displayName":"Lens Dev","redirectUris":["https://Example.com/callback%2Foauth","http://127.0.0.1:8080/callback"],"grantTypes":["authorization_code","refresh_token"],"enabled":true}`,
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			postable := new(PostableAuthClient)
			require.NoError(t, json.Unmarshal([]byte(testCase.body), postable))

			client, err := NewCustomAuthClient(orgID, postable, "signozauthclient.com")
			require.NoError(t, err)

			got, err := json.Marshal(client)
			require.NoError(t, err)

			echoed := new(PostableAuthClient)
			require.NoError(t, json.Unmarshal(got, echoed))
			assert.Equal(t, postable, echoed)

			var body map[string]json.RawMessage
			require.NoError(t, json.Unmarshal(got, &body))
			assert.JSONEq(t, `true`, string(body["consentRequired"]))
			assert.JSONEq(t, `"custom"`, string(body["type"]))
		})
	}
}

func TestAuthClientGetPutRoundTrip(t *testing.T) {
	orgID := valuer.MustNewUUID("019b8b36-5ca7-7f5d-9a96-d0994f08a2ca")

	client, err := newAuthClient("signoz-web", "SigNoz Web", AuthClientTypeManaged, "signoz-web.signozauthclient.com", []AuthClientRedirectURI{MustNewAuthClientRedirectURI("https://example.com/callback")}, []AuthClientGrantType{AuthClientGrantTypeAuthorizationCode, AuthClientGrantTypeRefreshToken}, false, false, orgID)
	require.NoError(t, err)

	got, err := json.Marshal(client)
	require.NoError(t, err)

	updatable := new(UpdatableAuthClient)
	require.NoError(t, json.Unmarshal(got, updatable))

	require.NotNil(t, updatable.DisplayName)
	assert.Equal(t, client.DisplayName, *updatable.DisplayName)
	require.NotNil(t, updatable.RedirectURIs)
	assert.Equal(t, client.RedirectURIs, *updatable.RedirectURIs)
	require.NotNil(t, updatable.GrantTypes)
	assert.Equal(t, client.GrantTypes, *updatable.GrantTypes)
	require.NotNil(t, updatable.Enabled)
	assert.False(t, *updatable.Enabled)
}

func TestNewAuthClientFromStorable(t *testing.T) {
	testCases := []struct {
		name                 string
		clientType           AuthClientType
		redirectURI          string
		mcpURL               *url.URL
		expectedRedirectURIs []string
		expectedError        bool
	}{
		{
			name:                 "Managed_PrefixAndTrailingSlash",
			clientType:           AuthClientTypeManaged,
			redirectURI:          "{{.MCPURL}}/oauth/callback",
			mcpURL:               &url.URL{Scheme: "https", Host: "obs.example.com", Path: "/signoz/mcp/"},
			expectedRedirectURIs: []string{"https://obs.example.com/signoz/mcp/oauth/callback"},
		},
		{
			name:                 "Managed_MCPURLUnset_Skipped",
			clientType:           AuthClientTypeManaged,
			redirectURI:          "{{.MCPURL}}/oauth/callback",
			mcpURL:               nil,
			expectedRedirectURIs: []string{},
		},
		{
			name:                 "Managed_MCPURLUnusable_Skipped",
			clientType:           AuthClientTypeManaged,
			redirectURI:          "{{.MCPURL}}/oauth/callback",
			mcpURL:               &url.URL{Scheme: "http", Host: "mcp.example.com", Path: "/mcp"},
			expectedRedirectURIs: []string{},
		},
		{
			name:          "Managed_Function_Error",
			clientType:    AuthClientTypeManaged,
			redirectURI:   "{{printf .MCPURL}}/oauth/callback",
			mcpURL:        &url.URL{Scheme: "https", Host: "mcp.example.com", Path: "/mcp"},
			expectedError: true,
		},
		{
			name:          "Managed_Condition_Error",
			clientType:    AuthClientTypeManaged,
			redirectURI:   "{{if .MCPURL}}https://example.com{{end}}/oauth/callback",
			mcpURL:        &url.URL{Scheme: "https", Host: "mcp.example.com", Path: "/mcp"},
			expectedError: true,
		},
		{
			name:          "Managed_UnknownField_Error",
			clientType:    AuthClientTypeManaged,
			redirectURI:   "{{.Unknown}}/oauth/callback",
			mcpURL:        &url.URL{Scheme: "https", Host: "mcp.example.com", Path: "/mcp"},
			expectedError: true,
		},
		{
			name:                 "Custom_Template_NotExecuted",
			clientType:           AuthClientTypeCustom,
			redirectURI:          "https://example.com/{{.MCPURL}}",
			mcpURL:               &url.URL{Scheme: "https", Host: "mcp.example.com", Path: "/mcp"},
			expectedRedirectURIs: []string{"https://example.com/{{.MCPURL}}"},
		},
		{
			name:          "Custom_InvalidRedirectURI_Error",
			clientType:    AuthClientTypeCustom,
			redirectURI:   "http://example.com/callback",
			expectedError: true,
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			client, err := NewAuthClientFromStorable(&StorableAuthClient{Type: testCase.clientType, RedirectURIs: []string{testCase.redirectURI}}, NewAuthClientTemplateData(testCase.mcpURL))

			if testCase.expectedError {
				assert.True(t, errors.Ast(err, errors.TypeInternal))
				return
			}

			require.NoError(t, err)
			redirectURIs := make([]string, len(client.RedirectURIs))
			for index, redirectURI := range client.RedirectURIs {
				redirectURIs[index] = redirectURI.String()
			}
			assert.Equal(t, testCase.expectedRedirectURIs, redirectURIs)
		})
	}
}

func TestAuthClientUpdate(t *testing.T) {
	orgID := valuer.MustNewUUID("019b8b36-5ca7-7f5d-9a96-d0994f08a2ca")

	testCases := []struct {
		name            string
		clientType      AuthClientType
		updatable       *UpdatableAuthClient
		expectedMessage string
	}{
		{
			name:       "Custom_AllFields",
			clientType: AuthClientTypeCustom,
			updatable:  &UpdatableAuthClient{DisplayName: new("Lens updated"), RedirectURIs: &[]AuthClientRedirectURI{MustNewAuthClientRedirectURI("https://example.com/updated")}, GrantTypes: &[]AuthClientGrantType{AuthClientGrantTypeRefreshToken}, Enabled: new(false)},
		},
		{
			name:            "Managed_EnabledOnly_Error",
			clientType:      AuthClientTypeManaged,
			updatable:       &UpdatableAuthClient{Enabled: new(false)},
			expectedMessage: "cannot be modified",
		},
		{
			name:            "Managed_DisplayName_Error",
			clientType:      AuthClientTypeManaged,
			updatable:       &UpdatableAuthClient{DisplayName: new("Lens updated")},
			expectedMessage: "cannot be modified",
		},
		{
			name:            "Custom_BlankDisplayName_Error",
			clientType:      AuthClientTypeCustom,
			updatable:       &UpdatableAuthClient{DisplayName: new(" ")},
			expectedMessage: "displayName is required",
		},
		{
			name:            "Custom_NoRedirectURIs_Error",
			clientType:      AuthClientTypeCustom,
			updatable:       &UpdatableAuthClient{RedirectURIs: &[]AuthClientRedirectURI{}},
			expectedMessage: "at least 1 URI",
		},
		{
			name:            "Custom_NoGrantTypes_Error",
			clientType:      AuthClientTypeCustom,
			updatable:       &UpdatableAuthClient{GrantTypes: &[]AuthClientGrantType{}},
			expectedMessage: "at least 1 grant type",
		},
		{
			name:            "NilInput_Error",
			clientType:      AuthClientTypeCustom,
			updatable:       nil,
			expectedMessage: "input is nil",
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			client, err := newAuthClient("lens", "Lens", testCase.clientType, "lens.signozauthclient.com", []AuthClientRedirectURI{MustNewAuthClientRedirectURI("https://example.com/callback")}, []AuthClientGrantType{AuthClientGrantTypeAuthorizationCode}, true, true, orgID)
			require.NoError(t, err)
			originalDisplayName := client.DisplayName
			originalRedirectURIs := slices.Clone(client.RedirectURIs)
			originalClientID := client.ClientID

			err = client.Update(testCase.updatable)

			if testCase.expectedMessage != "" {
				require.Error(t, err)
				assert.True(t, errors.Ast(err, errors.TypeInvalidInput))
				assert.Contains(t, err.Error(), testCase.expectedMessage)
				assert.Equal(t, originalDisplayName, client.DisplayName)
				assert.Equal(t, originalRedirectURIs, client.RedirectURIs)
				return
			}

			require.NoError(t, err)
			assert.Equal(t, originalClientID, client.ClientID)
			assert.True(t, client.ConsentRequired)
			if testCase.updatable.DisplayName != nil {
				assert.Equal(t, *testCase.updatable.DisplayName, client.DisplayName)
			}
			if testCase.updatable.RedirectURIs != nil {
				assert.Equal(t, *testCase.updatable.RedirectURIs, client.RedirectURIs)
			}
			if testCase.updatable.GrantTypes != nil {
				assert.Equal(t, *testCase.updatable.GrantTypes, client.GrantTypes)
			}
			assert.Equal(t, *testCase.updatable.Enabled, client.Enabled)
		})
	}
}
