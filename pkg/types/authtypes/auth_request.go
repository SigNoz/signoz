package authtypes

import (
	"encoding/json"
	"strings"
	"time"

	"github.com/SigNoz/signoz/pkg/types/cachetypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

const AuthRequestTTL = 10 * time.Minute

var _ cachetypes.Cacheable = (*AuthRequest)(nil)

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

func NewAuthRequest(request *OAuthAuthorizeRequest) *AuthRequest {
	now := time.Now()

	return &AuthRequest{
		ID:                  valuer.GenerateUUID(),
		ClientID:            request.ClientID,
		RedirectURI:         request.RedirectURI,
		Scopes:              strings.Fields(request.Scope),
		State:               request.State,
		Resource:            request.Resource,
		CodeChallenge:       request.CodeChallenge,
		CodeChallengeMethod: OAuthCodeChallengeMethodS256,
		ExpiresAt:           now.Add(AuthRequestTTL),
		CreatedAt:           now,
	}
}

func AuthRequestCacheKey(id valuer.UUID) string {
	return "auth_request:" + id.StringValue()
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
