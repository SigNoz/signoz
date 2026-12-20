package opaquetokenizer

import (
	"context"
	"path/filepath"
	"testing"
	"time"

	"github.com/SigNoz/signoz/pkg/cache"
	"github.com/SigNoz/signoz/pkg/cache/memorycache"
	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/factory/factorytest"
	"github.com/SigNoz/signoz/pkg/sqlstore"
	"github.com/SigNoz/signoz/pkg/sqlstore/sqlitesqlstore"
	"github.com/SigNoz/signoz/pkg/tokenizer/tokenizerstore/sqltokenizerstore"
	"github.com/SigNoz/signoz/pkg/types/authtypes"
	"github.com/SigNoz/signoz/pkg/valuer"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestDeleteTokenByRefreshToken(t *testing.T) {
	testCases := []struct {
		name              string
		refreshTokenField string
	}{
		{name: "CurrentRefreshToken", refreshTokenField: "refresh-token"},
		{name: "PreviousRefreshToken", refreshTokenField: "previous-refresh-token"},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			ctx := context.Background()
			tokenCache, err := memorycache.New(ctx, factorytest.NewSettings(), cache.Config{Provider: "memory", Memory: cache.Memory{NumCounters: 1000, MaxCost: 1 << 20}})
			require.NoError(t, err)
			sqlStore := newOpaqueTokenizerTestStore(t)
			tokenStore := sqltokenizerstore.NewStore(sqlStore)
			provider := &provider{cache: tokenCache, tokenStore: tokenStore}
			token := &authtypes.Token{
				ID:               valuer.GenerateUUID(),
				Meta:             map[string]string{},
				AccessToken:      "current-access-token",
				PrevAccessToken:  "previous-access-token",
				RefreshToken:     "refresh-token",
				PrevRefreshToken: "previous-refresh-token",
				CreatedAt:        time.Now(),
				UpdatedAt:        time.Now(),
				UserID:           valuer.GenerateUUID(),
			}
			require.NoError(t, tokenStore.Create(ctx, token))
			require.NoError(t, tokenCache.Set(ctx, emptyOrgID, accessTokenCacheKey(token.AccessToken), token, time.Hour))
			require.NoError(t, tokenCache.Set(ctx, emptyOrgID, accessTokenCacheKey(token.PrevAccessToken), token, time.Hour))

			require.NoError(t, provider.DeleteTokenByRefreshToken(ctx, testCase.refreshTokenField))

			assert.True(t, errors.Ast(tokenCache.Get(ctx, emptyOrgID, accessTokenCacheKey(token.AccessToken), new(authtypes.Token)), errors.TypeNotFound))
			assert.True(t, errors.Ast(tokenCache.Get(ctx, emptyOrgID, accessTokenCacheKey(token.PrevAccessToken), new(authtypes.Token)), errors.TypeNotFound))
			remaining, err := tokenStore.ListByUserID(ctx, token.UserID)
			require.NoError(t, err)
			assert.Empty(t, remaining)
			assert.NoError(t, provider.DeleteTokenByRefreshToken(ctx, testCase.refreshTokenField))
		})
	}
}

func newOpaqueTokenizerTestStore(t *testing.T) sqlstore.SQLStore {
	t.Helper()
	store, err := sqlitesqlstore.New(context.Background(), factorytest.NewSettings(), sqlstore.Config{
		Provider: "sqlite",
		Connection: sqlstore.ConnectionConfig{
			MaxOpenConns:    1,
			MaxConnLifetime: 0,
		},
		Sqlite: sqlstore.SqliteConfig{
			Path:            filepath.Join(t.TempDir(), "test.db"),
			Mode:            "wal",
			BusyTimeout:     5 * time.Second,
			TransactionMode: "deferred",
		},
	})
	require.NoError(t, err)
	_, err = store.BunDB().NewCreateTable().Model((*authtypes.Token)(nil)).IfNotExists().Exec(context.Background())
	require.NoError(t, err)
	return store
}
