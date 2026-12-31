package authtypes

import (
	"strings"
	"testing"

	"github.com/stretchr/testify/assert"
	"golang.org/x/oauth2"
)

func TestAuthCodeVerifyCodeVerifier(t *testing.T) {
	codeVerifier := strings.Repeat("a", 43)

	testCases := []struct {
		name                string
		codeChallengeMethod string
		codeVerifier        string
		expectedValid       bool
	}{
		{name: "Valid", codeChallengeMethod: OAuthCodeChallengeMethodS256, codeVerifier: codeVerifier, expectedValid: true},
		{name: "WrongVerifier", codeChallengeMethod: OAuthCodeChallengeMethodS256, codeVerifier: strings.Repeat("b", 43)},
		{name: "ShortVerifier", codeChallengeMethod: OAuthCodeChallengeMethodS256, codeVerifier: strings.Repeat("a", 42)},
		{name: "LongVerifier", codeChallengeMethod: OAuthCodeChallengeMethodS256, codeVerifier: strings.Repeat("a", 129)},
		{name: "InvalidCharacter", codeChallengeMethod: OAuthCodeChallengeMethodS256, codeVerifier: strings.Repeat("a", 42) + "+"},
		{name: "PlainMethod", codeChallengeMethod: "plain", codeVerifier: codeVerifier},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			authCode := &AuthCode{CodeChallenge: oauth2.S256ChallengeFromVerifier(codeVerifier), CodeChallengeMethod: testCase.codeChallengeMethod}

			assert.Equal(t, testCase.expectedValid, authCode.VerifyCodeVerifier(testCase.codeVerifier))
		})
	}
}
