package opaquetokenizer

import (
	"context"
	"database/sql"
	"testing"
	"time"

	"github.com/DATA-DOG/go-sqlmock"
	"github.com/SigNoz/signoz/pkg/cache"
	"github.com/SigNoz/signoz/pkg/cache/cachetest"
	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/sqlstore"
	"github.com/SigNoz/signoz/pkg/sqlstore/sqlstoretest"
	"github.com/SigNoz/signoz/pkg/tokenizer"
	"github.com/SigNoz/signoz/pkg/tokenizer/tokenizerstore/sqltokenizerstore"
	"github.com/SigNoz/signoz/pkg/types/authtypes"
	"github.com/SigNoz/signoz/pkg/valuer"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

const rotateByRefreshTokenQuery = `SELECT .* FROM .*auth_token.* WHERE \(refresh_token = .*\) OR \(prev_refresh_token = .*\)`

func newOpaqueTestProvider(t *testing.T) (*provider, cache.Cache, *sqlstoretest.Provider) {
	t.Helper()

	tokenCache, err := cachetest.New(cache.Config{
		Memory: cache.Memory{
			NumCounters: 1000,
			MaxCost:     1 << 26,
		},
	})
	require.NoError(t, err)

	sqlStore := sqlstoretest.New(sqlstore.Config{Provider: "sqlite"}, sqlmock.QueryMatcherRegexp)
	provider := &provider{
		config: tokenizer.Config{
			Rotation: tokenizer.RotationConfig{
				Duration: time.Minute,
			},
			Lifetime: tokenizer.LifetimeConfig{
				Idle: 7 * 24 * time.Hour,
				Max:  30 * 24 * time.Hour,
			},
		},
		cache:      tokenCache,
		tokenStore: sqltokenizerstore.NewStore(sqlStore),
	}

	return provider, tokenCache, sqlStore
}

func newTokenRows(token *authtypes.Token) *sqlmock.Rows {
	return sqlmock.NewRows([]string{
		"id",
		"meta",
		"prev_access_token",
		"access_token",
		"prev_refresh_token",
		"refresh_token",
		"last_observed_at",
		"rotated_at",
		"created_at",
		"updated_at",
		"user_id",
	}).AddRow(
		token.ID.String(),
		[]byte(`{}`),
		token.PrevAccessToken,
		token.AccessToken,
		token.PrevRefreshToken,
		token.RefreshToken,
		token.LastObservedAt,
		token.RotatedAt,
		token.CreatedAt,
		token.UpdatedAt,
		token.UserID.String(),
	)
}

func TestRotateTokenByRefreshToken(t *testing.T) {
	ctx := context.Background()
	provider, tokenCache, sqlStore := newOpaqueTestProvider(t)
	token, err := authtypes.NewToken(map[string]string{}, valuer.GenerateUUID())
	require.NoError(t, err)

	accessToken, refreshToken := token.AccessToken, token.RefreshToken
	require.NoError(t, tokenCache.Set(ctx, emptyOrgID, accessTokenCacheKey(accessToken), token, time.Minute))
	sqlStore.Mock().ExpectQuery(rotateByRefreshTokenQuery).
		WillReturnRows(newTokenRows(token))
	sqlStore.Mock().ExpectExec(`UPDATE .*auth_token`).
		WillReturnResult(sqlmock.NewResult(0, 1))

	rotatedToken, err := provider.RotateTokenByRefreshToken(ctx, refreshToken)
	require.NoError(t, err)
	assert.NotEqual(t, accessToken, rotatedToken.AccessToken)
	assert.NotEqual(t, refreshToken, rotatedToken.RefreshToken)
	assert.Equal(t, accessToken, rotatedToken.PrevAccessToken)
	assert.Equal(t, refreshToken, rotatedToken.PrevRefreshToken)
	assert.False(t, rotatedToken.RotatedAt.IsZero())

	cachedToken := new(authtypes.Token)
	require.NoError(t, tokenCache.Get(ctx, emptyOrgID, accessTokenCacheKey(rotatedToken.AccessToken), cachedToken))
	assert.Equal(t, rotatedToken.AccessToken, cachedToken.AccessToken)
	assert.Equal(t, rotatedToken.RefreshToken, cachedToken.RefreshToken)
	err = tokenCache.Get(ctx, emptyOrgID, accessTokenCacheKey(accessToken), new(authtypes.Token))
	assert.True(t, errors.Ast(err, errors.TypeNotFound))

	// Repeating the request with the previous refresh token returns the
	// rotated token without updating the store or changing the cache.
	sqlStore.Mock().ExpectQuery(rotateByRefreshTokenQuery).
		WillReturnRows(newTokenRows(rotatedToken))

	repeatedToken, err := provider.RotateTokenByRefreshToken(ctx, refreshToken)
	require.NoError(t, err)
	assert.Equal(t, rotatedToken, repeatedToken)
	cachedToken = new(authtypes.Token)
	require.NoError(t, tokenCache.Get(ctx, emptyOrgID, accessTokenCacheKey(rotatedToken.AccessToken), cachedToken))
	assert.Equal(t, rotatedToken.RefreshToken, cachedToken.RefreshToken)
	require.NoError(t, sqlStore.Mock().ExpectationsWereMet())
}

func TestRotateTokenByRefreshTokenNotFound(t *testing.T) {
	provider, _, sqlStore := newOpaqueTestProvider(t)
	sqlStore.Mock().ExpectQuery(rotateByRefreshTokenQuery).
		WillReturnError(sql.ErrNoRows)

	token, err := provider.RotateTokenByRefreshToken(context.Background(), "unknown")
	assert.Nil(t, token)
	require.Error(t, err)
	assert.True(t, errors.Ast(err, errors.TypeUnauthenticated))
	assert.True(t, errors.Asc(err, errors.CodeUnauthenticated))
	require.NoError(t, sqlStore.Mock().ExpectationsWereMet())
}
