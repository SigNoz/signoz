package authtypes

import (
	"encoding/json"
	"fmt"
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

	for _, name := range []string{"mcp", "cli", "web"} {
		t.Run(name, func(t *testing.T) {
			client, err := NewManagedAuthClient(orgID, name, "SigNoz "+name, redirectURIs, grantTypes, "signozauthclient.com")
			require.NoError(t, err)

			assert.False(t, client.ID.IsZero())
			assert.Equal(t, client.CreatedAt, client.UpdatedAt)
			assert.Equal(t, AuthClientTypeManaged, client.Type)
			assert.Equal(t, name, client.Name)
			assert.Equal(t, "SigNoz "+name, client.DisplayName)
			assert.Equal(t, name+".signozauthclient.com", client.ClientID)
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
			clientName:      "MCP",
			displayName:     "SigNoz",
			grantTypes:      []string{AuthClientGrantTypeAuthorizationCode},
			domain:          "signozauthclient.com",
			expectedMessage: "name",
		},
		{
			name:            "UnreservedName",
			clientName:      "lens",
			displayName:     "SigNoz",
			grantTypes:      []string{AuthClientGrantTypeAuthorizationCode},
			domain:          "signozauthclient.com",
			expectedMessage: "managed auth client name",
		},
		{
			name:            "BlankDisplayName",
			clientName:      "mcp",
			displayName:     " \t",
			grantTypes:      []string{AuthClientGrantTypeAuthorizationCode},
			domain:          "signozauthclient.com",
			expectedMessage: "displayName is required",
		},
		{
			name:            "EmptyGrantTypes",
			clientName:      "mcp",
			displayName:     "SigNoz",
			grantTypes:      nil,
			domain:          "signozauthclient.com",
			expectedMessage: "at least 1 grant type",
		},
		{
			name:            "UnknownGrantType",
			clientName:      "mcp",
			displayName:     "SigNoz",
			grantTypes:      []string{"client_credentials"},
			domain:          "signozauthclient.com",
			expectedMessage: "grant type",
		},
		{
			name:            "EmptyDomain",
			clientName:      "mcp",
			displayName:     "SigNoz",
			grantTypes:      []string{AuthClientGrantTypeAuthorizationCode},
			domain:          "",
			expectedMessage: "domain",
		},
		{
			name:            "MalformedDomain",
			clientName:      "mcp",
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
			name: "ReservedName",
			postable: &PostableAuthClient{
				Name:         "mcp",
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
	managed := &AuthClient{Type: AuthClientTypeManaged, Name: "mcp"}
	err := managed.ErrIfManaged()
	require.Error(t, err)
	assert.True(t, errors.Ast(err, errors.TypeUnsupported))
	assert.True(t, errors.Asc(err, ErrCodeAuthClientUnsupported))

	custom := &AuthClient{Type: AuthClientTypeCustom, Name: "lens"}
	assert.NoError(t, custom.ErrIfManaged())
}

func TestNewGettableAuthClient(t *testing.T) {
	orgID := valuer.MustNewUUID("019b8b36-5ca7-7f5d-9a96-d0994f08a2ca")
	client, err := NewManagedAuthClient(orgID, "mcp", "SigNoz MCP", []string{"https://example.com/callback"}, []string{AuthClientGrantTypeAuthorizationCode}, "signozauthclient.com")
	require.NoError(t, err)

	data, err := json.Marshal(NewGettableAuthClient(client))
	require.NoError(t, err)

	var payload map[string]any
	require.NoError(t, json.Unmarshal(data, &payload))
	assert.Len(t, payload, 12)
	assert.Equal(t, client.ID.String(), payload["id"])
	assert.Equal(t, "managed", payload["type"])
	assert.Equal(t, "mcp", payload["name"])
	assert.Equal(t, "SigNoz MCP", payload["displayName"])
	assert.Equal(t, "mcp.signozauthclient.com", payload["clientId"])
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

func TestPostableAuthClientAcceptsRedirectURIs(t *testing.T) {
	tenRedirectURIs := make([]string, 10)
	for index := range tenRedirectURIs {
		tenRedirectURIs[index] = fmt.Sprintf("https://example.com/callback/%d", index)
	}
	maxLengthPrefix := "https://example.com/"
	maxLengthRedirectURI := maxLengthPrefix + strings.Repeat("a", 2048-len(maxLengthPrefix))

	testCases := []struct {
		name         string
		redirectURIs []string
	}{
		{
			name:         "SingleHTTPS_PreservesExactString",
			redirectURIs: []string{"https://Example.com/callback%2Foauth?client=MCP"},
		},
		{
			name:         "TenURIs",
			redirectURIs: tenRedirectURIs,
		},
		{
			name:         "MaxLength2048",
			redirectURIs: []string{maxLengthRedirectURI},
		},
		{
			name:         "HTTPSLocalhost",
			redirectURIs: []string{"https://localhost/callback"},
		},
		{
			name:         "HTTPSPortAndQuery",
			redirectURIs: []string{"https://example.com:8443/callback?client=mcp"},
		},
		{
			name:         "CaseAndEncodingDifferencesAreNotDuplicates",
			redirectURIs: []string{"https://example.com/callback", "https://Example.com/callback", "https://example.com/callback%2F"},
		},
		{
			name:         "HTTPIPv4Loopback",
			redirectURIs: []string{"http://127.0.0.1/callback"},
		},
		{
			name:         "HTTPIPv4LoopbackPort",
			redirectURIs: []string{"http://127.0.0.1:3000/callback"},
		},
		{
			name:         "HTTPIPv6Loopback",
			redirectURIs: []string{"http://[::1]/callback"},
		},
		{
			name:         "HTTPIPv6LoopbackPort",
			redirectURIs: []string{"http://[::1]:3000/callback"},
		},
		{
			name:         "UppercaseScheme",
			redirectURIs: []string{"HTTPS://Example.com/callback"},
		},
		{
			name:         "EncodedFragmentAndAsterisk",
			redirectURIs: []string{"https://example.com/callback%23fragment?value=%2A"},
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			body, err := json.Marshal(map[string]any{"redirectUris": testCase.redirectURIs})
			require.NoError(t, err)

			postable := new(PostableAuthClient)
			err = json.Unmarshal(body, postable)
			require.NoError(t, err)
			assert.Equal(t, testCase.redirectURIs, postable.RedirectURIs)
		})
	}
}

func TestPostableAuthClientRequiresRedirectURIs(t *testing.T) {
	testCases := []struct {
		name string
		body string
	}{
		{name: "Missing", body: `{}`},
		{name: "Null", body: `{"redirectUris":null}`},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			postable := new(PostableAuthClient)
			err := json.Unmarshal([]byte(testCase.body), postable)
			require.Error(t, err)
			assert.True(t, errors.Ast(err, errors.TypeInvalidInput))
			assert.True(t, errors.Asc(err, ErrCodeAuthClientInvalidInput))
			assert.Contains(t, err.Error(), "at least 1 URI")
		})
	}
}

func TestAuthClientRedirectURIsRejectInvalidInput(t *testing.T) {
	elevenRedirectURIs := make([]string, 11)
	for index := range elevenRedirectURIs {
		elevenRedirectURIs[index] = fmt.Sprintf("https://example.com/callback/%d", index)
	}
	tooLongPrefix := "https://example.com/"
	tooLongRedirectURI := tooLongPrefix + strings.Repeat("a", 2049-len(tooLongPrefix))

	testCases := []struct {
		name         string
		redirectURIs []string
		expectedRule string
		failedURI    string
	}{
		{
			name:         "EmptyList",
			redirectURIs: []string{},
			expectedRule: "at least 1 URI",
		},
		{
			name:         "ElevenURIs",
			redirectURIs: elevenRedirectURIs,
			expectedRule: "at most 10 URIs",
		},
		{
			name:         "Duplicate",
			redirectURIs: []string{"https://example.com/callback", "https://example.com/callback"},
			expectedRule: "duplicated",
			failedURI:    "https://example.com/callback",
		},
		{
			name:         "Length2049",
			redirectURIs: []string{tooLongRedirectURI},
			expectedRule: "at most 2048 characters",
			failedURI:    tooLongRedirectURI,
		},
		{
			name:         "AbsolutePath",
			redirectURIs: []string{"/callback"},
			expectedRule: "absolute URL",
			failedURI:    "/callback",
		},
		{
			name:         "RelativePath",
			redirectURIs: []string{"callback"},
			expectedRule: "absolute URL",
			failedURI:    "callback",
		},
		{
			name:         "SchemeRelative",
			redirectURIs: []string{"//example.com/callback"},
			expectedRule: "absolute URL",
			failedURI:    "//example.com/callback",
		},
		{
			name:         "MalformedURL",
			redirectURIs: []string{"https://exa mple.com/callback"},
			expectedRule: "absolute URL",
			failedURI:    "https://exa mple.com/callback",
		},
		{
			name:         "HTTPSWithoutHost",
			redirectURIs: []string{"https://"},
			expectedRule: "absolute URL",
			failedURI:    "https://",
		},
		{
			name:         "OpaqueHTTPSURL",
			redirectURIs: []string{"https:callback"},
			expectedRule: "absolute URL with a host",
			failedURI:    "https:callback",
		},
		{
			name:         "Fragment",
			redirectURIs: []string{"https://example.com/callback#fragment"},
			expectedRule: "fragment",
			failedURI:    "https://example.com/callback#fragment",
		},
		{
			name:         "EmptyTrailingFragment",
			redirectURIs: []string{"https://example.com/callback#"},
			expectedRule: "fragment",
			failedURI:    "https://example.com/callback#",
		},
		{
			name:         "UserInfo",
			redirectURIs: []string{"https://user:pass@example.com/callback"},
			expectedRule: "user info",
			failedURI:    "https://user:pass@example.com/callback",
		},
		{
			name:         "EmptyUserInfo",
			redirectURIs: []string{"https://@example.com/callback"},
			expectedRule: "user info",
			failedURI:    "https://@example.com/callback",
		},
		{
			name:         "LoopbackLookalikeWithUserInfo",
			redirectURIs: []string{"http://127.0.0.1@evil.com/callback"},
			expectedRule: "user info",
			failedURI:    "http://127.0.0.1@evil.com/callback",
		},
		{
			name:         "AsteriskInPath",
			redirectURIs: []string{"https://example.com/*"},
			expectedRule: "'*'",
			failedURI:    "https://example.com/*",
		},
		{
			name:         "AsteriskInQuery",
			redirectURIs: []string{"https://example.com/callback?value=*"},
			expectedRule: "'*'",
			failedURI:    "https://example.com/callback?value=*",
		},
		{
			name:         "AsteriskInHost",
			redirectURIs: []string{"https://*.example.com/callback"},
			expectedRule: "'*'",
			failedURI:    "https://*.example.com/callback",
		},
		{
			name:         "HTTPLocalhost",
			redirectURIs: []string{"http://localhost/callback"},
			expectedRule: "must use https",
			failedURI:    "http://localhost/callback",
		},
		{
			name:         "HTTPLocalhostPort",
			redirectURIs: []string{"http://localhost:3000/callback"},
			expectedRule: "must use https",
			failedURI:    "http://localhost:3000/callback",
		},
		{
			name:         "HTTPOtherHost",
			redirectURIs: []string{"http://example.com/callback"},
			expectedRule: "must use https",
			failedURI:    "http://example.com/callback",
		},
		{
			name:         "HTTPLoopbackHostnameLookalike",
			redirectURIs: []string{"http://127.0.0.1.example.com/callback"},
			expectedRule: "must use https",
			failedURI:    "http://127.0.0.1.example.com/callback",
		},
		{
			name:         "HTTPUnspecifiedIPv4",
			redirectURIs: []string{"http://0.0.0.0/callback"},
			expectedRule: "must use https",
			failedURI:    "http://0.0.0.0/callback",
		},
		{
			name:         "HTTPUnspecifiedIPv6",
			redirectURIs: []string{"http://[::]/callback"},
			expectedRule: "must use https",
			failedURI:    "http://[::]/callback",
		},
		{
			name:         "PrivateUseScheme",
			redirectURIs: []string{"cursor://example.com/callback"},
			expectedRule: "must use https",
			failedURI:    "cursor://example.com/callback",
		},
		{
			name:         "FTPScheme",
			redirectURIs: []string{"ftp://example.com/callback"},
			expectedRule: "must use https",
			failedURI:    "ftp://example.com/callback",
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			body, err := json.Marshal(map[string]any{"redirectUris": testCase.redirectURIs})
			require.NoError(t, err)

			assertError := func(t *testing.T, err error) {
				require.Error(t, err)
				assert.True(t, errors.Ast(err, errors.TypeInvalidInput))
				assert.True(t, errors.Asc(err, ErrCodeAuthClientInvalidInput))
				assert.Contains(t, err.Error(), testCase.expectedRule)
				if testCase.failedURI != "" {
					assert.Contains(t, err.Error(), testCase.failedURI)
				}
			}

			t.Run("Postable", func(t *testing.T) {
				postable := new(PostableAuthClient)
				assertError(t, json.Unmarshal(body, postable))
			})
			t.Run("Updatable", func(t *testing.T) {
				updatable := new(UpdatableAuthClient)
				assertError(t, json.Unmarshal(body, updatable))
			})
		})
	}
}

func TestUpdatableAuthClientRedirectURIs(t *testing.T) {
	testCases := []struct {
		name         string
		body         string
		expectedURIs []string
		expectedNil  bool
	}{
		{
			name:        "Absent",
			body:        `{}`,
			expectedNil: true,
		},
		{
			name:        "Null",
			body:        `{"redirectUris":null}`,
			expectedNil: true,
		},
		{
			name:         "Present_PreservesExactStrings",
			body:         `{"redirectUris":["https://Example.com/callback%2Foauth","http://[::1]:3000/callback"]}`,
			expectedURIs: []string{"https://Example.com/callback%2Foauth", "http://[::1]:3000/callback"},
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			updatable := new(UpdatableAuthClient)
			err := json.Unmarshal([]byte(testCase.body), updatable)
			require.NoError(t, err)
			if testCase.expectedNil {
				assert.Nil(t, updatable.RedirectURIs)
				return
			}
			require.NotNil(t, updatable.RedirectURIs)
			assert.Equal(t, testCase.expectedURIs, *updatable.RedirectURIs)
		})
	}
}

func TestAuthClientConstructorsValidateRedirectURIs(t *testing.T) {
	orgID := valuer.MustNewUUID("019b8b36-5ca7-7f5d-9a96-d0994f08a2ca")
	redirectURIs := []string{"/callback"}
	grantTypes := []string{AuthClientGrantTypeAuthorizationCode}

	managed, err := NewManagedAuthClient(orgID, "mcp", "SigNoz MCP", redirectURIs, grantTypes, "signozauthclient.com")
	require.Error(t, err)
	assert.Nil(t, managed)
	assert.True(t, errors.Ast(err, errors.TypeInvalidInput))
	assert.True(t, errors.Asc(err, ErrCodeAuthClientInvalidInput))
	assert.Contains(t, err.Error(), "/callback")

	custom, err := NewCustomAuthClient(orgID, &PostableAuthClient{
		Name:         "lens",
		DisplayName:  "Lens",
		RedirectURIs: redirectURIs,
		GrantTypes:   grantTypes,
	}, "signozauthclient.com")
	require.Error(t, err)
	assert.Nil(t, custom)
	assert.True(t, errors.Ast(err, errors.TypeInvalidInput))
	assert.True(t, errors.Asc(err, ErrCodeAuthClientInvalidInput))
	assert.Contains(t, err.Error(), "/callback")
}
