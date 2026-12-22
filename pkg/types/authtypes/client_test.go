package authtypes

import (
	"encoding/json"
	"fmt"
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
			client, err := newAuthClient(testCase.clientName, testCase.displayName, AuthClientTypeCustom, "lens.signozauthclient.com", []string{"https://example.com/callback"}, testCase.grantTypes, true, false, orgID)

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
		consentRequired bool
		expectedError   bool
	}{
		{name: "ConsentRequired", clientName: "signoz-mcp", consentRequired: true},
		{name: "ConsentNotRequired", clientName: "signoz-web", consentRequired: false},
		{name: "UnprefixedName_Error", clientName: "lens", consentRequired: true, expectedError: true},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			client, err := NewManagedAuthClient(testCase.clientName, "SigNoz", []string{"https://example.com/callback"}, []AuthClientGrantType{AuthClientGrantTypeAuthorizationCode}, "signozauthclient.com", testCase.consentRequired, orgID)

			if testCase.expectedError {
				require.Error(t, err)
				assert.True(t, errors.Ast(err, errors.TypeInvalidInput))
				assert.Contains(t, err.Error(), "must start with")
				return
			}

			require.NoError(t, err)
			assert.Equal(t, AuthClientTypeManaged, client.Type)
			assert.Equal(t, testCase.clientName+".signozauthclient.com", client.ClientID)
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
			postable:        &PostableAuthClient{Name: "lens", DisplayName: "Lens", RedirectURIs: []string{"https://example.com/callback"}, GrantTypes: []AuthClientGrantType{AuthClientGrantTypeAuthorizationCode}},
			expectedEnabled: true,
		},
		{
			name:            "EnabledFalse_Disabled",
			postable:        &PostableAuthClient{Name: "lens", DisplayName: "Lens", RedirectURIs: []string{"https://example.com/callback"}, GrantTypes: []AuthClientGrantType{AuthClientGrantTypeAuthorizationCode}, Enabled: new(false)},
			expectedEnabled: false,
		},
		{
			name:            "NilInput_Error",
			postable:        nil,
			expectedMessage: "input is nil",
		},
		{
			name:            "InvalidRedirectURI_Error",
			postable:        &PostableAuthClient{Name: "lens", DisplayName: "Lens", RedirectURIs: []string{"/callback"}, GrantTypes: []AuthClientGrantType{AuthClientGrantTypeAuthorizationCode}},
			expectedMessage: "absolute URL",
		},
		{
			name:            "ReservedPrefix_Error",
			postable:        &PostableAuthClient{Name: "signozlens", DisplayName: "Lens", RedirectURIs: []string{"https://example.com/callback"}, GrantTypes: []AuthClientGrantType{AuthClientGrantTypeAuthorizationCode}},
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

	client, err := NewManagedAuthClient("signoz-web", "SigNoz Web", []string{"https://example.com/callback"}, []AuthClientGrantType{AuthClientGrantTypeAuthorizationCode, AuthClientGrantTypeRefreshToken}, "signozauthclient.com", false, orgID)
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
			updatable:  &UpdatableAuthClient{DisplayName: new("Lens updated"), RedirectURIs: &[]string{"https://example.com/updated"}, GrantTypes: &[]AuthClientGrantType{AuthClientGrantTypeRefreshToken}, Enabled: new(false)},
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
			name:            "Custom_InvalidRedirectURI_Error",
			clientType:      AuthClientTypeCustom,
			updatable:       &UpdatableAuthClient{RedirectURIs: &[]string{"http://example.com/callback"}},
			expectedMessage: "must use https",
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
			client, err := newAuthClient("lens", "Lens", testCase.clientType, "lens.signozauthclient.com", []string{"https://example.com/callback"}, []AuthClientGrantType{AuthClientGrantTypeAuthorizationCode}, true, true, orgID)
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

func TestValidateRedirectURIs(t *testing.T) {
	tenRedirectURIs := make([]string, 10)
	elevenRedirectURIs := make([]string, 11)
	for index := range elevenRedirectURIs {
		elevenRedirectURIs[index] = fmt.Sprintf("https://example.com/callback/%d", index)
	}
	copy(tenRedirectURIs, elevenRedirectURIs)

	prefix := "https://example.com/"
	maxLengthRedirectURI := prefix + strings.Repeat("a", 2048-len(prefix))
	maxLengthMultibyteRedirectURI := prefix + strings.Repeat("é", 2048-len(prefix))
	tooLongRedirectURI := prefix + strings.Repeat("a", 2049-len(prefix))
	tooLongMultibyteRedirectURI := prefix + strings.Repeat("é", 2049-len(prefix))

	testCases := []struct {
		name            string
		redirectURIs    []string
		expectedMessage string
	}{
		{name: "MixedCaseHostAndEncodedPath", redirectURIs: []string{"https://Example.com/callback%2Foauth?client=MCP"}},
		{name: "TenURIs", redirectURIs: tenRedirectURIs},
		{name: "MaxLength2048", redirectURIs: []string{maxLengthRedirectURI}},
		{name: "MaxLength2048MultibyteCharacters", redirectURIs: []string{maxLengthMultibyteRedirectURI}},
		{name: "HTTPSLocalhost", redirectURIs: []string{"https://localhost/callback"}},
		{name: "HTTPSPortAndQuery", redirectURIs: []string{"https://example.com:8443/callback?client=mcp"}},
		{name: "CaseAndEncodingDifferencesAreNotDuplicates", redirectURIs: []string{"https://example.com/callback", "https://Example.com/callback", "https://example.com/callback%2F"}},
		{name: "HTTPIPv4Loopback", redirectURIs: []string{"http://127.0.0.1/callback"}},
		{name: "HTTPIPv4LoopbackPort", redirectURIs: []string{"http://127.0.0.1:3000/callback"}},
		{name: "HTTPIPv6Loopback", redirectURIs: []string{"http://[::1]/callback"}},
		{name: "HTTPIPv6LoopbackPort", redirectURIs: []string{"http://[::1]:3000/callback"}},
		{name: "HTTPLocalhost", redirectURIs: []string{"http://localhost/callback"}},
		{name: "HTTPLocalhostPort", redirectURIs: []string{"http://localhost:3000/callback"}},
		{name: "UppercaseScheme", redirectURIs: []string{"HTTPS://Example.com/callback"}},
		{name: "EncodedFragmentAndAsterisk", redirectURIs: []string{"https://example.com/callback%23fragment?value=%2A"}},
		{name: "EmptyList_Error", redirectURIs: []string{}, expectedMessage: "at least 1 URI"},
		{name: "NilList_Error", redirectURIs: nil, expectedMessage: "at least 1 URI"},
		{name: "ElevenURIs_Error", redirectURIs: elevenRedirectURIs, expectedMessage: "at most 10 URIs"},
		{name: "Duplicate_Error", redirectURIs: []string{"https://example.com/callback", "https://example.com/callback"}, expectedMessage: "duplicated"},
		{name: "Length2049_Error", redirectURIs: []string{tooLongRedirectURI}, expectedMessage: "at most 2048 characters"},
		{name: "Length2049MultibyteCharacters_Error", redirectURIs: []string{tooLongMultibyteRedirectURI}, expectedMessage: "at most 2048 characters"},
		{name: "AbsolutePath_Error", redirectURIs: []string{"/callback"}, expectedMessage: "absolute URL"},
		{name: "RelativePath_Error", redirectURIs: []string{"callback"}, expectedMessage: "absolute URL"},
		{name: "SchemeRelative_Error", redirectURIs: []string{"//example.com/callback"}, expectedMessage: "absolute URL"},
		{name: "MalformedURL_Error", redirectURIs: []string{"https://exa mple.com/callback"}, expectedMessage: "invalid character"},
		{name: "HTTPSWithoutHost_Error", redirectURIs: []string{"https://"}, expectedMessage: "absolute URL"},
		{name: "HTTPSPortWithoutHost_Error", redirectURIs: []string{"https://:8443/callback"}, expectedMessage: "absolute URL with a host"},
		{name: "OpaqueHTTPSURL_Error", redirectURIs: []string{"https:callback"}, expectedMessage: "absolute URL with a host"},
		{name: "Fragment_Error", redirectURIs: []string{"https://example.com/callback#fragment"}, expectedMessage: "fragment"},
		{name: "EmptyTrailingFragment_Error", redirectURIs: []string{"https://example.com/callback#"}, expectedMessage: "fragment"},
		{name: "UserInfo_Error", redirectURIs: []string{"https://user:pass@example.com/callback"}, expectedMessage: "user info"},
		{name: "EmptyUserInfo_Error", redirectURIs: []string{"https://@example.com/callback"}, expectedMessage: "user info"},
		{name: "LoopbackLookalikeWithUserInfo_Error", redirectURIs: []string{"http://127.0.0.1@evil.com/callback"}, expectedMessage: "user info"},
		{name: "AsteriskInPath_Error", redirectURIs: []string{"https://example.com/*"}, expectedMessage: "'*'"},
		{name: "AsteriskInQuery_Error", redirectURIs: []string{"https://example.com/callback?value=*"}, expectedMessage: "'*'"},
		{name: "AsteriskInHost_Error", redirectURIs: []string{"https://*.example.com/callback"}, expectedMessage: "'*'"},
		{name: "HTTPOtherHost_Error", redirectURIs: []string{"http://example.com/callback"}, expectedMessage: "must use https"},
		{name: "HTTPLoopbackHostnameLookalike_Error", redirectURIs: []string{"http://127.0.0.1.example.com/callback"}, expectedMessage: "must use https"},
		{name: "HTTPLocalhostLookalike_Error", redirectURIs: []string{"http://localhost.example.com/callback"}, expectedMessage: "must use https"},
		{name: "HTTPUnspecifiedIPv4_Error", redirectURIs: []string{"http://0.0.0.0/callback"}, expectedMessage: "must use https"},
		{name: "HTTPUnspecifiedIPv6_Error", redirectURIs: []string{"http://[::]/callback"}, expectedMessage: "must use https"},
		{name: "PrivateUseScheme_Error", redirectURIs: []string{"cursor://example.com/callback"}, expectedMessage: "must use https"},
		{name: "FTPScheme_Error", redirectURIs: []string{"ftp://example.com/callback"}, expectedMessage: "must use https"},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			err := validateRedirectURIs(testCase.redirectURIs)

			if testCase.expectedMessage == "" {
				assert.NoError(t, err)
				return
			}

			require.Error(t, err)
			assert.True(t, errors.Ast(err, errors.TypeInvalidInput))
			assert.True(t, errors.Asc(err, ErrCodeAuthClientInvalidInput))
			assert.Contains(t, err.Error(), testCase.expectedMessage)
		})
	}
}

func TestAuthClientHasRedirectURI(t *testing.T) {
	testCases := []struct {
		name        string
		registered  string
		redirectURI string
		expected    bool
	}{
		{name: "HTTPS_Same", registered: "https://example.com/callback", redirectURI: "https://example.com/callback", expected: true},
		{name: "HTTPS_DifferentPort", registered: "https://example.com:8443/callback", redirectURI: "https://example.com:9443/callback"},
		{name: "HTTPSLocalhost_DifferentPort", registered: "https://localhost:8443/callback", redirectURI: "https://localhost:9443/callback"},
		{name: "IPv4_DifferentPort", registered: "http://127.0.0.1:3000/callback", redirectURI: "http://127.0.0.1:51004/callback", expected: true},
		{name: "IPv6_DifferentPort", registered: "http://[::1]:3000/callback", redirectURI: "http://[::1]:51004/callback", expected: true},
		{name: "Localhost_DifferentPort", registered: "http://localhost:3000/callback", redirectURI: "http://localhost:51004/callback", expected: true},
		{name: "Localhost_RegisteredWithoutPort", registered: "http://localhost/callback", redirectURI: "http://localhost:51004/callback", expected: true},
		{name: "Localhost_RequestedWithoutPort", registered: "http://localhost:3000/callback", redirectURI: "http://localhost/callback", expected: true},
		{name: "Loopback_DifferentHost", registered: "http://127.0.0.1:3000/callback", redirectURI: "http://localhost:3000/callback"},
		{name: "Loopback_DifferentScheme", registered: "http://127.0.0.1:3000/callback", redirectURI: "https://127.0.0.1:3000/callback"},
		{name: "Loopback_DifferentPath", registered: "http://127.0.0.1:3000/callback", redirectURI: "http://127.0.0.1:51004/other"},
		{name: "Loopback_DifferentPathEncoding", registered: "http://127.0.0.1:3000/a/b", redirectURI: "http://127.0.0.1:51004/a%2Fb"},
		{name: "Loopback_DifferentQuery", registered: "http://127.0.0.1:3000/callback?client=cli", redirectURI: "http://127.0.0.1:51004/callback?client=mcp"},
		{name: "Loopback_AddedFragment", registered: "http://127.0.0.1:3000/callback", redirectURI: "http://127.0.0.1:51004/callback#"},
		{name: "Loopback_AddedUserInfo", registered: "http://127.0.0.1:3000/callback", redirectURI: "http://user@127.0.0.1:51004/callback"},
		{name: "Loopback_UserInfoLookalike", registered: "http://127.0.0.1:3000/callback", redirectURI: "http://127.0.0.1:51004@evil.com/callback"},
		{name: "Loopback_HostLookalike", registered: "http://localhost:3000/callback", redirectURI: "http://localhost.evil.com:3000/callback"},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			client := &AuthClient{RedirectURIs: []string{testCase.registered}}

			assert.Equal(t, testCase.expected, client.HasRedirectURI(testCase.redirectURI))
		})
	}
}
