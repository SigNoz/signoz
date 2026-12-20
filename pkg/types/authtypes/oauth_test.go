package authtypes

import (
	"encoding/hex"
	"strings"
	"testing"
	"time"

	"github.com/SigNoz/signoz/pkg/valuer"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestAuthRequestCacheRoundTrip(t *testing.T) {
	request := &AuthRequest{
		ID:                  valuer.GenerateUUID(),
		ClientID:            "mcp.signozauthclient.com",
		RedirectURI:         "https://client.example/callback",
		Scopes:              []string{"openid", "profile"},
		State:               "request-state",
		Resource:            "https://resource.example",
		CodeChallenge:       strings.Repeat("a", 43),
		CodeChallengeMethod: "S256",
		CreatedAt:           time.Now().Add(-time.Minute).UTC().Truncate(time.Second),
		ExpiresAt:           time.Now().Add(time.Minute).UTC().Truncate(time.Second),
	}

	assert.Equal(t, "auth_request:"+request.ID.StringValue(), AuthRequestCacheKey(request.ID))

	data, err := request.MarshalBinary()
	require.NoError(t, err)
	decoded := new(AuthRequest)
	require.NoError(t, decoded.UnmarshalBinary(data))
	assert.Equal(t, request, decoded)
	assert.False(t, decoded.IsExpired())
}

func TestAuthCodeCacheRoundTrip(t *testing.T) {
	code := &AuthCode{
		ID:                  valuer.GenerateUUID(),
		OrgID:               valuer.GenerateUUID(),
		AuthClientID:        valuer.GenerateUUID(),
		UserID:              valuer.GenerateUUID(),
		ClientID:            "cli.signozauthclient.com",
		RedirectURI:         "https://client.example/oauth",
		Scopes:              []string{"profile"},
		Resource:            "https://api.example",
		CodeChallenge:       strings.Repeat("b", 43),
		CodeChallengeMethod: "S256",
		CreatedAt:           time.Now().UTC().Truncate(time.Second),
		ExpiresAt:           time.Now().Add(time.Minute).UTC().Truncate(time.Second),
	}

	rawCode := "raw-authorization-code"
	cacheKey := AuthCodeCacheKey(rawCode)
	assert.True(t, strings.HasPrefix(cacheKey, "auth_code:"))
	suffix := strings.TrimPrefix(cacheKey, "auth_code:")
	_, err := hex.DecodeString(suffix)
	require.NoError(t, err)
	assert.Len(t, suffix, 64)
	assert.NotContains(t, cacheKey, rawCode)
	assert.NotEqual(t, cacheKey, AuthCodeCacheKey("another-authorization-code"))

	data, err := code.MarshalBinary()
	require.NoError(t, err)
	decoded := new(AuthCode)
	require.NoError(t, decoded.UnmarshalBinary(data))
	assert.Equal(t, code, decoded)
	assert.False(t, decoded.IsExpired())
}

func TestOAuthCacheTypes_IsExpired(t *testing.T) {
	testCases := []struct {
		name      string
		expiresAt time.Time
		expected  bool
	}{
		{name: "Future", expiresAt: time.Now().Add(time.Minute), expected: false},
		{name: "Past", expiresAt: time.Now().Add(-time.Minute), expected: true},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			request := &AuthRequest{ExpiresAt: testCase.expiresAt}
			code := &AuthCode{ExpiresAt: testCase.expiresAt}
			assert.Equal(t, testCase.expected, request.IsExpired())
			assert.Equal(t, testCase.expected, code.IsExpired())
		})
	}
}
