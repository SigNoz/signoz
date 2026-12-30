package authtypes

import (
	"context"
	"encoding/json"
	"net/url"
	"slices"
	"strconv"
	"time"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/types/cachetypes"
	"github.com/SigNoz/signoz/pkg/valuer"
	"github.com/sethvargo/go-password/password"
	"github.com/uptrace/bun"
)

var (
	ErrCodeTokenRotationRequired    = errors.MustNewCode("token_rotation_required")
	ErrCodeTokenExpired             = errors.MustNewCode("token_expired")
	ErrCodeTokenNotFound            = errors.MustNewCode("token_not_found")
	ErrCodeTokenOlderLastObservedAt = errors.MustNewCode("token_older_last_observed_at")
)

var _ cachetypes.Cacheable = (*Token)(nil)

type PostableRotateToken struct {
	RefreshToken string `json:"refreshToken"`
}

type StorableToken = Token

type GettableToken struct {
	TokenType    string `json:"tokenType"`
	AccessToken  string `json:"accessToken"`
	RefreshToken string `json:"refreshToken"`
	ExpiresIn    int    `json:"expiresIn"`
}

type Token struct {
	bun.BaseModel `bun:"table:auth_token,alias:auth_token"`

	ID               valuer.UUID       `bun:"id,pk,type:text"`
	Meta             map[string]string `bun:"meta,notnull"`
	PrevAccessToken  string            `bun:"prev_access_token,nullzero"`
	AccessToken      string            `bun:"access_token,notnull"`
	PrevRefreshToken string            `bun:"prev_refresh_token,nullzero"`
	RefreshToken     string            `bun:"refresh_token,notnull"`
	LastObservedAt   time.Time         `bun:"last_observed_at,nullzero"`
	RotatedAt        time.Time         `bun:"rotated_at,nullzero"`
	CreatedAt        time.Time         `bun:"created_at,notnull"`
	UpdatedAt        time.Time         `bun:"updated_at,notnull"`
	UserID           valuer.UUID       `bun:"user_id,notnull"`
	AuthClientID     *valuer.UUID      `bun:"auth_client_id,type:text"`
}

func NewToken(meta map[string]string, userID valuer.UUID, authClientID *valuer.UUID) (*Token, error) {
	accessToken := password.MustGenerate(32, 10, 0, true, true)
	refreshToken := password.MustGenerate(32, 12, 0, true, true)

	return &Token{
		ID:               valuer.GenerateUUID(),
		Meta:             meta,
		PrevAccessToken:  "",
		AccessToken:      accessToken,
		PrevRefreshToken: "",
		RefreshToken:     refreshToken,
		LastObservedAt:   time.Time{},
		RotatedAt:        time.Time{},
		CreatedAt:        time.Now(),
		UpdatedAt:        time.Now(),
		UserID:           userID,
		AuthClientID:     authClientID,
	}, nil
}

func NewTokenFromAccessTokenAndRefreshToken(accessToken string, refreshToken string, meta map[string]string, userID valuer.UUID, authClientID *valuer.UUID) (*Token, error) {
	return &Token{
		ID:               valuer.UUID{},
		Meta:             meta,
		PrevAccessToken:  "",
		AccessToken:      accessToken,
		PrevRefreshToken: "",
		RefreshToken:     refreshToken,
		LastObservedAt:   time.Time{},
		RotatedAt:        time.Time{},
		CreatedAt:        time.Now(),
		UpdatedAt:        time.Now(),
		UserID:           userID,
		AuthClientID:     authClientID,
	}, nil
}

func NewGettableTokenFromToken(token *Token, rotationInterval time.Duration) *GettableToken {
	return &GettableToken{
		TokenType:    "bearer",
		AccessToken:  token.AccessToken,
		RefreshToken: token.RefreshToken,
		ExpiresIn:    token.ExpiresIn(rotationInterval),
	}
}

func NewURLValuesFromToken(token *Token, rotationInterval time.Duration) url.Values {
	return url.Values{
		"tokenType":    {"bearer"},
		"accessToken":  {token.AccessToken},
		"refreshToken": {token.RefreshToken},
		"expiresIn":    {strconv.Itoa(int(time.Until(token.RotationAt(rotationInterval)).Seconds()))},
	}
}

func (typ *PostableRotateToken) UnmarshalJSON(data []byte) error {
	type Alias PostableRotateToken
	var temp Alias

	if err := json.Unmarshal(data, &temp); err != nil {
		return err
	}

	if temp.RefreshToken == "" {
		return errors.New(errors.TypeInvalidInput, errors.CodeInvalidInput, "refresh token is required")
	}

	*typ = PostableRotateToken(temp)
	return nil
}

func (typ *Token) IsValid(rotationInterval time.Duration, idleDuration time.Duration, maxDuration time.Duration) error {
	// Check for expiration
	if err := typ.IsExpired(idleDuration, maxDuration); err != nil {
		return err
	}

	// Check for rotation
	if err := typ.IsRotationRequired(rotationInterval); err != nil {
		return err
	}

	return nil
}

func (typ *Token) IsExpired(idleDuration time.Duration, maxDuration time.Duration) error {
	// If now - last_seen_at > idle_duration, the token will be considered as expired.
	if !typ.LastObservedAt.IsZero() && typ.LastObservedAt.Before(time.Now().Add(-idleDuration)) {
		return errors.New(errors.TypeUnauthenticated, ErrCodeTokenExpired, "token has not been used for too long")
	}

	// If now - created_at > max_duration, the token will be considered as expired.
	if typ.CreatedAt.Before(time.Now().Add(-maxDuration)) {
		return errors.New(errors.TypeUnauthenticated, ErrCodeTokenExpired, "token was created a long time ago")
	}

	return nil
}

func (typ *Token) IsRotationRequired(rotationInterval time.Duration) error {
	if !typ.RotatedAt.IsZero() && typ.RotatedAt.Before(time.Now().Add(-rotationInterval)) {
		return errors.New(errors.TypeUnauthenticated, ErrCodeTokenRotationRequired, "token needs to be rotated")
	}

	if typ.RotatedAt.IsZero() && typ.CreatedAt.Before(time.Now().Add(-rotationInterval)) {
		return errors.New(errors.TypeUnauthenticated, ErrCodeTokenRotationRequired, "token needs to be rotated")
	}

	return nil
}

func (typ *Token) Rotate(accessTokenOrPrevAccessToken string, refreshTokenOrPrevRefreshToken string, rotationDuration time.Duration, idleDuration time.Duration, maxDuration time.Duration) error {
	if typ.AuthClientID != nil {
		return errors.New(errors.TypeUnauthenticated, errors.CodeUnauthenticated, "token was issued to an auth client")
	}

	if typ.PrevAccessToken == accessTokenOrPrevAccessToken && typ.PrevRefreshToken == refreshTokenOrPrevRefreshToken {
		// If the token has been rotated within the rotation duration, do nothing and return the same token.
		if typ.isRotatedWithin(rotationDuration) {
			return nil
		}

		return errors.New(errors.TypeUnauthenticated, errors.CodeUnauthenticated, "invalid token pair")
	}

	if typ.AccessToken != accessTokenOrPrevAccessToken || typ.RefreshToken != refreshTokenOrPrevRefreshToken {
		return errors.New(errors.TypeUnauthenticated, errors.CodeUnauthenticated, "invalid token pair")
	}

	return typ.rotate(idleDuration, maxDuration)
}

func (typ *Token) RotateByRefreshToken(refreshTokenOrPrevRefreshToken string, rotationDuration time.Duration, idleDuration time.Duration, maxDuration time.Duration) error {
	if typ.PrevRefreshToken == refreshTokenOrPrevRefreshToken {
		// If the token has been rotated within the rotation duration, do nothing and return the same token.
		if typ.isRotatedWithin(rotationDuration) {
			return nil
		}

		return errors.New(errors.TypeUnauthenticated, errors.CodeUnauthenticated, "invalid refresh token")
	}

	if typ.RefreshToken != refreshTokenOrPrevRefreshToken {
		return errors.New(errors.TypeUnauthenticated, errors.CodeUnauthenticated, "invalid refresh token")
	}

	return typ.rotate(idleDuration, maxDuration)
}

func (typ *Token) IsIssuedToAny(clients []*AuthClient) bool {
	return typ.AuthClientID != nil && slices.ContainsFunc(clients, func(client *AuthClient) bool {
		return client.ID == *typ.AuthClientID
	})
}

func (typ *Token) RotationAt(rotationInterval time.Duration) time.Time {
	if typ.RotatedAt.IsZero() {
		return typ.CreatedAt.Add(rotationInterval)
	}

	return typ.RotatedAt.Add(rotationInterval)
}

// ExpiresIn returns the seconds left until rotation, never below 0: OAuth 2.1 keeps expires_in as 1*DIGIT (RFC 6749 Appendix A.14).
func (typ *Token) ExpiresIn(rotationInterval time.Duration) int {
	return max(0, int(time.Until(typ.RotationAt(rotationInterval)).Seconds()))
}

func (typ *Token) UpdateLastObservedAt(lastObservedAt time.Time) error {
	if lastObservedAt.Before(typ.LastObservedAt) {
		return errors.New(errors.TypeInvalidInput, ErrCodeTokenOlderLastObservedAt, "last observed at is before the current last observed at")
	}

	typ.LastObservedAt = lastObservedAt
	typ.UpdatedAt = time.Now()

	return nil
}

func (typ Token) MarshalBinary() ([]byte, error) {
	return json.Marshal(typ)
}

func (typ *Token) UnmarshalBinary(data []byte) error {
	return json.Unmarshal(data, typ)
}

func (typ *Token) isRotatedWithin(rotationDuration time.Duration) bool {
	return !typ.RotatedAt.IsZero() && typ.RotatedAt.After(time.Now().Add(-rotationDuration))
}

func (typ *Token) rotate(idleDuration time.Duration, maxDuration time.Duration) error {
	if err := typ.IsExpired(idleDuration, maxDuration); err != nil {
		return err
	}

	// Generate new access and refresh tokens.
	typ.PrevAccessToken = typ.AccessToken
	typ.AccessToken = password.MustGenerate(32, 10, 0, true, true)
	typ.PrevRefreshToken = typ.RefreshToken
	typ.RefreshToken = password.MustGenerate(32, 12, 0, true, true)

	// Set the rotated at time.
	typ.RotatedAt = time.Now()

	// Set the updated at time.
	typ.UpdatedAt = time.Now()

	return nil
}

type TokenStore interface {
	// Create a new token.
	Create(context.Context, *StorableToken) error

	// Get an identity by userID.
	GetIdentityByUserID(context.Context, valuer.UUID) (*Identity, error)

	// Get a token by AccessToken.
	GetByAccessToken(context.Context, string) (*StorableToken, error)

	// Get a token by access token or previous access token.
	GetByAccessTokenOrPrevAccessToken(context.Context, string) (*StorableToken, error)

	// Get a token by refresh token or previous refresh token.
	GetByRefreshTokenOrPrevRefreshToken(context.Context, string) (*StorableToken, error)

	// Get a token by userID and refresh token.
	GetByUserIDAndRefreshToken(context.Context, valuer.UUID, string) (*StorableToken, error)

	// List all tokens by refresh token or previous refresh token.
	ListByRefreshTokenOrPrevRefreshToken(context.Context, string) ([]*StorableToken, error)

	// List all tokens by orgIDs.
	ListByOrgIDs(context.Context, []valuer.UUID) ([]*StorableToken, error)

	// List all tokens by orgID.
	ListByOrgID(context.Context, valuer.UUID) ([]*StorableToken, error)

	// List all tokens by userID.
	ListByUserID(context.Context, valuer.UUID) ([]*StorableToken, error)

	// List all tokens by auth client ID.
	ListByAuthClientID(context.Context, valuer.UUID) ([]*StorableToken, error)

	// Update a token only if its stored refresh token still matches, so concurrent rotations cannot overwrite each other. Returns not found otherwise.
	UpdateByIDAndRefreshToken(context.Context, *StorableToken, string) error

	// Delete a token by access token.
	DeleteByAccessToken(context.Context, string) error

	// Delete many tokens by IDs.
	DeleteMany(context.Context, []valuer.UUID) error

	// Delete a token by userID.
	DeleteByUserID(context.Context, valuer.UUID) error

	// Update last observed at of the given tokens.
	UpdateLastObservedAt(context.Context, []*StorableToken) error
}
