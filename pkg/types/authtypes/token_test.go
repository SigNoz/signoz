package authtypes

import (
	"maps"
	"testing"
	"time"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/valuer"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

const (
	testRotationDuration = 60 * time.Second
	testIdleDuration     = 7 * 24 * time.Hour
	testMaxDuration      = 30 * 24 * time.Hour
)

func newRotatedToken(t *testing.T, rotatedAt time.Time) (*Token, string, string) {
	t.Helper()

	token, err := NewToken(map[string]string{}, valuer.GenerateUUID())
	require.NoError(t, err)

	prevAccessToken, prevRefreshToken := token.AccessToken, token.RefreshToken
	require.NoError(t, token.Rotate(prevAccessToken, prevRefreshToken, testRotationDuration, testIdleDuration, testMaxDuration))
	token.RotatedAt = rotatedAt

	return token, prevAccessToken, prevRefreshToken
}

func TestTokenRotateByRefreshToken(t *testing.T) {
	token, err := NewToken(map[string]string{}, valuer.GenerateUUID())
	require.NoError(t, err)

	accessToken, refreshToken := token.AccessToken, token.RefreshToken
	updatedAt := token.UpdatedAt

	require.NoError(t, token.RotateByRefreshToken(refreshToken, testRotationDuration, testIdleDuration, testMaxDuration))

	assert.NotEqual(t, accessToken, token.AccessToken)
	assert.NotEqual(t, refreshToken, token.RefreshToken)
	assert.Equal(t, accessToken, token.PrevAccessToken)
	assert.Equal(t, refreshToken, token.PrevRefreshToken)
	assert.False(t, token.RotatedAt.IsZero())
	assert.True(t, token.UpdatedAt.After(updatedAt))
}

func TestTokenRotateByPrevRefreshToken(t *testing.T) {
	testCases := []struct {
		name        string
		rotatedAt   time.Time
		expectedErr bool
	}{
		{name: "InsideRotationDuration", rotatedAt: time.Now().Add(-testRotationDuration / 2), expectedErr: false},
		{name: "OutsideRotationDuration", rotatedAt: time.Now().Add(-2 * testRotationDuration), expectedErr: true},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			token, _, prevRefreshToken := newRotatedToken(t, testCase.rotatedAt)

			expectedToken := &Token{
				ID:               token.ID,
				Meta:             maps.Clone(token.Meta),
				PrevAccessToken:  token.PrevAccessToken,
				AccessToken:      token.AccessToken,
				PrevRefreshToken: token.PrevRefreshToken,
				RefreshToken:     token.RefreshToken,
				LastObservedAt:   token.LastObservedAt,
				RotatedAt:        token.RotatedAt,
				CreatedAt:        token.CreatedAt,
				UpdatedAt:        token.UpdatedAt,
				UserID:           token.UserID,
			}

			err := token.RotateByRefreshToken(prevRefreshToken, testRotationDuration, testIdleDuration, testMaxDuration)
			if testCase.expectedErr {
				require.Error(t, err)
				assert.True(t, errors.Ast(err, errors.TypeUnauthenticated))
				assert.ErrorContains(t, err, "invalid refresh token")
			} else {
				assert.NoError(t, err)
			}

			assert.Equal(t, expectedToken, token)
		})
	}
}

func TestTokenRotateByInvalidRefreshToken(t *testing.T) {
	token, err := NewToken(map[string]string{}, valuer.GenerateUUID())
	require.NoError(t, err)

	expectedToken := &Token{
		ID:               token.ID,
		Meta:             maps.Clone(token.Meta),
		PrevAccessToken:  token.PrevAccessToken,
		AccessToken:      token.AccessToken,
		PrevRefreshToken: token.PrevRefreshToken,
		RefreshToken:     token.RefreshToken,
		LastObservedAt:   token.LastObservedAt,
		RotatedAt:        token.RotatedAt,
		CreatedAt:        token.CreatedAt,
		UpdatedAt:        token.UpdatedAt,
		UserID:           token.UserID,
	}

	err = token.RotateByRefreshToken("invalid", testRotationDuration, testIdleDuration, testMaxDuration)
	require.Error(t, err)
	assert.True(t, errors.Ast(err, errors.TypeUnauthenticated))
	assert.ErrorContains(t, err, "invalid refresh token")
	assert.Equal(t, expectedToken, token)
}

func TestTokenRotateByRefreshTokenExpired(t *testing.T) {
	testCases := []struct {
		name  string
		setup func(*Token)
	}{
		{
			name: "IdleLifetimeExceeded",
			setup: func(token *Token) {
				token.LastObservedAt = time.Now().Add(-2 * testIdleDuration)
			},
		},
		{
			name: "MaxLifetimeExceeded",
			setup: func(token *Token) {
				token.CreatedAt = time.Now().Add(-2 * testMaxDuration)
			},
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			token, err := NewToken(map[string]string{}, valuer.GenerateUUID())
			require.NoError(t, err)
			testCase.setup(token)

			expectedToken := &Token{
				ID:               token.ID,
				Meta:             maps.Clone(token.Meta),
				PrevAccessToken:  token.PrevAccessToken,
				AccessToken:      token.AccessToken,
				PrevRefreshToken: token.PrevRefreshToken,
				RefreshToken:     token.RefreshToken,
				LastObservedAt:   token.LastObservedAt,
				RotatedAt:        token.RotatedAt,
				CreatedAt:        token.CreatedAt,
				UpdatedAt:        token.UpdatedAt,
				UserID:           token.UserID,
			}

			err = token.RotateByRefreshToken(token.RefreshToken, testRotationDuration, testIdleDuration, testMaxDuration)
			require.Error(t, err)
			assert.True(t, errors.Ast(err, errors.TypeUnauthenticated))
			assert.Equal(t, expectedToken, token)
		})
	}
}

func TestTokenRotatePrevPair(t *testing.T) {
	testCases := []struct {
		name      string
		rotatedAt time.Time
		wantErr   bool
	}{
		{name: "InsideRotationDuration", rotatedAt: time.Now().Add(-testRotationDuration / 2), wantErr: false},
		{name: "OutsideRotationDuration", rotatedAt: time.Now().Add(-2 * testRotationDuration), wantErr: true},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			token, prevAccessToken, prevRefreshToken := newRotatedToken(t, testCase.rotatedAt)
			accessToken, refreshToken := token.AccessToken, token.RefreshToken

			err := token.Rotate(prevAccessToken, prevRefreshToken, testRotationDuration, testIdleDuration, testMaxDuration)
			if testCase.wantErr {
				require.Error(t, err)
				assert.True(t, errors.Ast(err, errors.TypeUnauthenticated))
			} else {
				require.NoError(t, err)
			}

			assert.Equal(t, accessToken, token.AccessToken)
			assert.Equal(t, refreshToken, token.RefreshToken)
			assert.Equal(t, prevAccessToken, token.PrevAccessToken)
			assert.Equal(t, prevRefreshToken, token.PrevRefreshToken)
			assert.Equal(t, testCase.rotatedAt, token.RotatedAt)
		})
	}
}
