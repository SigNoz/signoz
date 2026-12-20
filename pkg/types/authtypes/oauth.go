package authtypes

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"time"

	"github.com/SigNoz/signoz/pkg/types/cachetypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

const (
	AuthRequestTTL = 10 * time.Minute
	AuthCodeTTL    = 5 * time.Minute
)

var (
	_ cachetypes.Cacheable = (*AuthRequest)(nil)
	_ cachetypes.Cacheable = (*AuthCode)(nil)
)

type AuthRequest struct {
	ID                  valuer.UUID `json:"id"`
	ClientID            string      `json:"clientId"`
	RedirectURI         string      `json:"redirectUri"`
	Scopes              []string    `json:"scopes"`
	State               string      `json:"state"`
	Resource            string      `json:"resource"`
	CodeChallenge       string      `json:"codeChallenge"`
	CodeChallengeMethod string      `json:"codeChallengeMethod"`
	ExpiresAt           time.Time   `json:"expiresAt"`
	CreatedAt           time.Time   `json:"createdAt"`
}

type AuthCode struct {
	ID                  valuer.UUID `json:"id"`
	OrgID               valuer.UUID `json:"orgId"`
	AuthClientID        valuer.UUID `json:"authClientId"`
	UserID              valuer.UUID `json:"userId"`
	ClientID            string      `json:"clientId"`
	RedirectURI         string      `json:"redirectUri"`
	Scopes              []string    `json:"scopes"`
	Resource            string      `json:"resource"`
	CodeChallenge       string      `json:"codeChallenge"`
	CodeChallengeMethod string      `json:"codeChallengeMethod"`
	ExpiresAt           time.Time   `json:"expiresAt"`
	CreatedAt           time.Time   `json:"createdAt"`
}

func AuthRequestCacheKey(id valuer.UUID) string {
	return "auth_request:" + id.StringValue()
}

func AuthCodeCacheKey(code string) string {
	digest := sha256.Sum256([]byte(code))
	return "auth_code:" + hex.EncodeToString(digest[:])
}

func (request *AuthRequest) IsExpired() bool {
	return time.Now().After(request.ExpiresAt)
}

func (request AuthRequest) MarshalBinary() ([]byte, error) {
	return json.Marshal(request)
}

func (request *AuthRequest) UnmarshalBinary(data []byte) error {
	return json.Unmarshal(data, request)
}

func (code *AuthCode) IsExpired() bool {
	return time.Now().After(code.ExpiresAt)
}

func (code AuthCode) MarshalBinary() ([]byte, error) {
	return json.Marshal(code)
}

func (code *AuthCode) UnmarshalBinary(data []byte) error {
	return json.Unmarshal(data, code)
}
