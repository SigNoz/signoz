package authtypes

import (
	"crypto/rand"
	"crypto/subtle"
	"encoding/json"
	"regexp"
	"time"

	"golang.org/x/oauth2"

	"github.com/SigNoz/signoz/pkg/types/cachetypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

const AuthCodeTTL = 5 * time.Minute

// RFC 7636 §4.1: 43 to 128 unreserved characters.
var oauthCodeVerifierRegex = regexp.MustCompile(`^[A-Za-z0-9._~-]{43,128}$`)

var _ cachetypes.Cacheable = (*AuthCode)(nil)

type AuthCode struct {
	ID                  valuer.UUID           `json:"id"`
	OrgID               valuer.UUID           `json:"orgId"`
	AuthClientID        valuer.UUID           `json:"authClientId"`
	UserID              valuer.UUID           `json:"userId"`
	ClientID            string                `json:"clientId"`
	RedirectURI         AuthClientRedirectURI `json:"redirectUri"`
	Scopes              []string              `json:"scopes"`
	Resource            string                `json:"resource"`
	CodeChallenge       string                `json:"codeChallenge"`
	CodeChallengeMethod string                `json:"codeChallengeMethod"`
	ExpiresAt           time.Time             `json:"expiresAt"`
	CreatedAt           time.Time             `json:"createdAt"`
}

// NewAuthCode returns the code to hand to the client and the AuthCode to store under its hash.
func NewAuthCode(orgID valuer.UUID, userID valuer.UUID, client *AuthClient, request *AuthRequest) (string, *AuthCode) {
	now := time.Now()

	return rand.Text(), &AuthCode{
		ID:                  valuer.GenerateUUID(),
		OrgID:               orgID,
		AuthClientID:        client.ID,
		UserID:              userID,
		ClientID:            request.ClientID,
		RedirectURI:         request.RedirectURI,
		Scopes:              request.Scopes,
		Resource:            request.Resource,
		CodeChallenge:       request.CodeChallenge,
		CodeChallengeMethod: request.CodeChallengeMethod,
		ExpiresAt:           now.Add(AuthCodeTTL),
		CreatedAt:           now,
	}
}

func (code *AuthCode) IsExpired() bool {
	return time.Now().After(code.ExpiresAt)
}

// VerifyCodeVerifier checks an RFC 7636 S256 code verifier in constant time.
func (code *AuthCode) VerifyCodeVerifier(codeVerifier string) bool {
	if code.CodeChallengeMethod != OAuthCodeChallengeMethodS256 || !oauthCodeVerifierRegex.MatchString(codeVerifier) {
		return false
	}

	return subtle.ConstantTimeCompare([]byte(oauth2.S256ChallengeFromVerifier(codeVerifier)), []byte(code.CodeChallenge)) == 1
}

func (code AuthCode) MarshalBinary() ([]byte, error) {
	return json.Marshal(code)
}

func (code *AuthCode) UnmarshalBinary(data []byte) error {
	return json.Unmarshal(data, code)
}
