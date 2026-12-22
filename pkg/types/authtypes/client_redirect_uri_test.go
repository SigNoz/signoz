package authtypes

import (
	"encoding/json"
	"fmt"
	"strings"
	"testing"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestNewAuthClientRedirectURIs(t *testing.T) {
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
			redirectURIs, err := NewAuthClientRedirectURIs(testCase.redirectURIs)

			if testCase.expectedMessage == "" {
				require.NoError(t, err)

				got, err := json.Marshal(redirectURIs)
				require.NoError(t, err)

				expected, err := json.Marshal(testCase.redirectURIs)
				require.NoError(t, err)
				assert.Equal(t, string(expected), string(got))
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
			redirectURIs, err := NewAuthClientRedirectURIs([]string{testCase.registered})
			require.NoError(t, err)
			client := &AuthClient{RedirectURIs: redirectURIs}

			assert.Equal(t, testCase.expected, client.HasRedirectURI(testCase.redirectURI))
		})
	}
}
