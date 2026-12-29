package snippertypes

import (
	"strings"
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/valuer"
)

func TestNewSnip_ValidURLs(t *testing.T) {
	orgID := valuer.GenerateUUID()

	testCases := []struct {
		name         string
		source       Source
		rawURL       string
		wantPath     string
		wantQuery    string
		wantFragment string
		wantURL      string
	}{
		{
			name:     "PathOnly_NoQueryOrFragment_Valid",
			source:   SourceUser,
			rawURL:   "/dashboards/123",
			wantPath: "/dashboards/123",
			wantURL:  "/dashboards/123",
		},
		{
			name:         "QueryAndEncodedFragment_PreservesPercentEncoding",
			source:       SourceUser,
			rawURL:       "/logs/logs-explorer?panelTypes=list#compositeQuery=%7B%22expr%22%3A%22100%25%22%7D",
			wantPath:     "/logs/logs-explorer",
			wantQuery:    "panelTypes=list",
			wantFragment: "compositeQuery=%7B%22expr%22%3A%22100%25%22%7D",
			wantURL:      "/logs/logs-explorer?panelTypes=list#compositeQuery=%7B%22expr%22%3A%22100%25%22%7D",
		},
		{
			name:         "SystemSource_FragmentOnly_Valid",
			source:       SourceSystem,
			rawURL:       "/traces/traces-explorer#compositeQuery=%7B%7D",
			wantPath:     "/traces/traces-explorer",
			wantFragment: "compositeQuery=%7B%7D",
			wantURL:      "/traces/traces-explorer#compositeQuery=%7B%7D",
		},
		{
			name:     "ServicesPath_AllowedDespiteSPrefix",
			source:   SourceUser,
			rawURL:   "/services/frontend",
			wantPath: "/services/frontend",
			wantURL:  "/services/frontend",
		},
		{
			name:     "SettingsPath_AllowedDespiteSPrefix",
			source:   SourceUser,
			rawURL:   "/settings/org",
			wantPath: "/settings/org",
			wantURL:  "/settings/org",
		},
		{
			name:     "TrailingEmptyDelimiters_NormalizedToBarePath",
			source:   SourceUser,
			rawURL:   "/metrics-explorer/explorer?#",
			wantPath: "/metrics-explorer/explorer",
			wantURL:  "/metrics-explorer/explorer",
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			snip, err := NewSnip(orgID, testCase.source, testCase.rawURL)
			require.NoError(t, err)

			assert.False(t, snip.ID.IsZero())
			assert.Equal(t, orgID, snip.OrgID)
			assert.Equal(t, testCase.source, snip.Source)
			assert.Equal(t, testCase.wantPath, snip.Path)
			assert.Equal(t, testCase.wantQuery, snip.Query)
			assert.Equal(t, testCase.wantFragment, snip.Fragment)
			assert.Equal(t, testCase.wantURL, snip.URL())
			assert.Equal(t, snip.CreatedAt, snip.LastSeenAt)
			assert.NotEmpty(t, snip.ContentHash)
			assert.NoError(t, snip.Validate())
		})
	}
}

func TestNewSnip_ContentHashCanonicalization(t *testing.T) {
	orgID := valuer.GenerateUUID()

	t.Run("ReorderedQueryParams_SameContentHash", func(t *testing.T) {
		a, err := NewSnip(orgID, SourceUser, "/logs/logs-explorer?b=2&a=1")
		require.NoError(t, err)
		b, err := NewSnip(orgID, SourceUser, "/logs/logs-explorer?a=1&b=2")
		require.NoError(t, err)

		assert.Equal(t, a.ContentHash, b.ContentHash)
	})

	t.Run("ReorderedFragmentParams_SameContentHash", func(t *testing.T) {
		a, err := NewSnip(orgID, SourceUser, "/logs/logs-explorer#options=1&compositeQuery=2")
		require.NoError(t, err)
		b, err := NewSnip(orgID, SourceUser, "/logs/logs-explorer#compositeQuery=2&options=1")
		require.NoError(t, err)

		assert.Equal(t, a.ContentHash, b.ContentHash)
	})

	t.Run("TrailingEmptyDelimiters_SameContentHashAsBarePath", func(t *testing.T) {
		a, err := NewSnip(orgID, SourceUser, "/logs/logs-explorer")
		require.NoError(t, err)
		b, err := NewSnip(orgID, SourceUser, "/logs/logs-explorer?#")
		require.NoError(t, err)

		assert.Equal(t, a.ContentHash, b.ContentHash)
	})

	t.Run("CrossFieldSplits_DistinctContentHash", func(t *testing.T) {
		a, err := NewSnip(orgID, SourceUser, "/a?b")
		require.NoError(t, err)
		b, err := NewSnip(orgID, SourceUser, "/ab")
		require.NoError(t, err)
		c, err := NewSnip(orgID, SourceUser, "/a#b")
		require.NoError(t, err)

		assert.NotEqual(t, a.ContentHash, b.ContentHash)
		assert.NotEqual(t, a.ContentHash, c.ContentHash)
	})

	t.Run("DifferentSources_DistinctContentHash", func(t *testing.T) {
		userSnip, err := NewSnip(orgID, SourceUser, "/logs/logs-explorer#compositeQuery=%7B%7D")
		require.NoError(t, err)
		systemSnip, err := NewSnip(orgID, SourceSystem, "/logs/logs-explorer#compositeQuery=%7B%7D")
		require.NoError(t, err)

		assert.NotEqual(t, userSnip.ContentHash, systemSnip.ContentHash)
	})
}

func TestNewSnip_InvalidInputs(t *testing.T) {
	orgID := valuer.GenerateUUID()

	t.Run("ZeroOrgID_Rejected", func(t *testing.T) {
		_, err := NewSnip(valuer.UUID{}, SourceUser, "/logs/logs-explorer")
		require.Error(t, err)
		assert.True(t, errors.Ast(err, errors.TypeInvalidInput))
	})

	t.Run("InvalidSource_Rejected", func(t *testing.T) {
		_, err := NewSnip(orgID, Source{}, "/traces/traces-explorer")
		require.Error(t, err)
		assert.True(t, errors.Asc(err, ErrCodeSnipInvalidSource))
	})

	testCases := []struct {
		name     string
		rawURL   string
		wantCode errors.Code
	}{
		{name: "EmptyURL_InvalidURL", rawURL: "", wantCode: ErrCodeSnipInvalidURL},
		{name: "ExceedsMaxLength_PayloadTooLarge", rawURL: "/" + strings.Repeat("a", MaxURLLength), wantCode: ErrCodeSnipPayloadTooLarge},
		{name: "HTTPScheme_InvalidURL", rawURL: "https://evil.com/logs", wantCode: ErrCodeSnipInvalidURL},
		{name: "JavaScriptScheme_InvalidURL", rawURL: "javascript:alert(1)", wantCode: ErrCodeSnipInvalidURL},
		{name: "ProtocolRelative_InvalidURL", rawURL: "//evil.com/logs", wantCode: ErrCodeSnipInvalidURL},
		{name: "EncodedLeadingSlash_InvalidURL", rawURL: "/%2fevil.com/logs", wantCode: ErrCodeSnipInvalidURL},
		{name: "BackslashOpenRedirect_InvalidURL", rawURL: `/\evil.com/logs`, wantCode: ErrCodeSnipInvalidURL},
		{name: "EncodedBackslash_InvalidURL", rawURL: "/%5cevil.com/logs", wantCode: ErrCodeSnipInvalidURL},
		{name: "ControlCharacters_InvalidURL", rawURL: "/logs\r\n", wantCode: ErrCodeSnipInvalidURL},
		{name: "UnencodedSpace_InvalidURL", rawURL: "/logs explorer", wantCode: ErrCodeSnipInvalidURL},
		{name: "RawPathTraversal_InvalidURL", rawURL: "/logs/../api/v1/users", wantCode: ErrCodeSnipInvalidURL},
		{name: "EncodedPathTraversal_InvalidURL", rawURL: "/%2e%2e/api/v1/users", wantCode: ErrCodeSnipInvalidURL},
		{name: "APIRoute_InvalidURL", rawURL: "/api/v1/users", wantCode: ErrCodeSnipInvalidURL},
		{name: "UppercaseAPIRoute_InvalidURL", rawURL: "/API/v1/snips", wantCode: ErrCodeSnipInvalidURL},
		{name: "LoginRoute_InvalidURL", rawURL: "/login", wantCode: ErrCodeSnipInvalidURL},
		{name: "LogoutRoute_InvalidURL", rawURL: "/logout", wantCode: ErrCodeSnipInvalidURL},
		{name: "SignupRoute_InvalidURL", rawURL: "/signup", wantCode: ErrCodeSnipInvalidURL},
		{name: "ShortLinkRoot_InvalidURL", rawURL: "/s", wantCode: ErrCodeSnipInvalidURL},
		{name: "ShortLinkRedirectLoop_InvalidURL", rawURL: "/s/0195c8a2-7b4d-7f12-9a3e-4c5d6e7f8a9b", wantCode: ErrCodeSnipInvalidURL},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			_, err := NewSnip(orgID, SourceUser, testCase.rawURL)
			require.Error(t, err)
			assert.True(t, errors.Ast(err, errors.TypeInvalidInput))
			assert.True(t, errors.Asc(err, testCase.wantCode), "expected code %s, got %v", testCase.wantCode, err)
		})
	}
}

func TestSnip_Touch(t *testing.T) {
	orgID := valuer.GenerateUUID()
	snip, err := NewSnip(orgID, SourceUser, "/alerts/overview")
	require.NoError(t, err)

	later := snip.CreatedAt.Add(12 * time.Hour)
	snip.Touch(later)

	assert.Equal(t, later, snip.LastSeenAt)
	assert.Equal(t, later, snip.UpdatedAt)
}

func TestSnip_Validate(t *testing.T) {
	orgID := valuer.GenerateUUID()

	t.Run("ZeroOrgID_Fails", func(t *testing.T) {
		snip, err := NewSnip(orgID, SourceUser, "/dashboards/456")
		require.NoError(t, err)

		snip.OrgID = valuer.UUID{}
		assert.Error(t, snip.Validate())
	})

	t.Run("EmptyContentHash_Fails", func(t *testing.T) {
		snip, err := NewSnip(orgID, SourceUser, "/alerts/list")
		require.NoError(t, err)

		snip.ContentHash = ""
		assert.Error(t, snip.Validate())
	})

	t.Run("DisallowedPath_Fails", func(t *testing.T) {
		snip, err := NewSnip(orgID, SourceUser, "/metrics-explorer/summary")
		require.NoError(t, err)

		snip.Path = "/api/v1/snips"
		err = snip.Validate()
		require.Error(t, err)
		assert.True(t, errors.Asc(err, ErrCodeSnipInvalidURL))
	})
}

func TestNewSource(t *testing.T) {
	userSource, err := NewSource("user")
	require.NoError(t, err)
	assert.Equal(t, SourceUser, userSource)

	systemSource, err := NewSource("system")
	require.NoError(t, err)
	assert.Equal(t, SourceSystem, systemSource)

	_, err = NewSource("unknown")
	require.Error(t, err)
	assert.True(t, errors.Asc(err, ErrCodeSnipInvalidSource))
}
