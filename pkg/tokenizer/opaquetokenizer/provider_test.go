package opaquetokenizer

import (
	"context"
	"path/filepath"
	"sync/atomic"
	"testing"
	"time"

	"github.com/SigNoz/signoz/pkg/cache"
	"github.com/SigNoz/signoz/pkg/cache/memorycache"
	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/factory/factorytest"
	"github.com/SigNoz/signoz/pkg/sqlstore"
	"github.com/SigNoz/signoz/pkg/sqlstore/sqlitesqlstore"
	"github.com/SigNoz/signoz/pkg/tokenizer"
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

			assertTokenNotCached(t, tokenCache, token.AccessToken)
			assertTokenNotCached(t, tokenCache, token.PrevAccessToken)
			remaining, err := tokenStore.ListByUserID(ctx, token.UserID)
			require.NoError(t, err)
			assert.Empty(t, remaining)
			assert.NoError(t, provider.DeleteTokenByRefreshToken(ctx, testCase.refreshTokenField))
		})
	}
}

func TestDeleteTokenByRefreshToken_ConcurrentRotation(t *testing.T) {
	ctx := context.Background()
	memoryCache, err := memorycache.New(ctx, factorytest.NewSettings(), cache.Config{Provider: "memory", Memory: cache.Memory{NumCounters: 1000, MaxCost: 1 << 20}})
	require.NoError(t, err)
	sqlStore := newOpaqueTokenizerTestStore(t)
	tokenStore := sqltokenizerstore.NewStore(sqlStore)
	token := &authtypes.Token{
		ID:              valuer.GenerateUUID(),
		Meta:            map[string]string{},
		AccessToken:     "current-access-token",
		PrevAccessToken: "previous-access-token",
		RefreshToken:    "refresh-token",
		CreatedAt:       time.Now(),
		UpdatedAt:       time.Now(),
		UserID:          valuer.GenerateUUID(),
	}
	require.NoError(t, tokenStore.Create(ctx, token))
	require.NoError(t, memoryCache.Set(ctx, emptyOrgID, accessTokenCacheKey(token.AccessToken), token, time.Hour))
	require.NoError(t, memoryCache.Set(ctx, emptyOrgID, accessTokenCacheKey(token.PrevAccessToken), token, time.Hour))

	tokenCache := &blockingDeleteCache{
		Cache:    memoryCache,
		cacheKey: accessTokenCacheKey(token.AccessToken),
		entered:  make(chan struct{}),
		release:  make(chan struct{}),
	}
	tokenCache.blockNext.Store(true)
	provider := &provider{
		config: tokenizer.Config{
			Rotation: tokenizer.RotationConfig{Duration: time.Hour},
			Lifetime: tokenizer.LifetimeConfig{Idle: time.Hour, Max: time.Hour},
		},
		cache:      tokenCache,
		tokenStore: tokenStore,
	}

	revokeDone := make(chan error, 1)
	go func() {
		revokeDone <- provider.DeleteTokenByRefreshToken(ctx, token.RefreshToken)
	}()

	select {
	case <-tokenCache.entered:
	case <-time.After(5 * time.Second):
		close(tokenCache.release)
		t.Fatal("revocation did not reach access-token cache eviction")
	}

	rotatedToken, rotateErr := provider.RotateTokenByRefreshToken(ctx, token.RefreshToken)
	close(tokenCache.release)
	require.NoError(t, <-revokeDone)

	if rotateErr == nil {
		require.NotNil(t, rotatedToken)
		assertTokenNotCached(t, memoryCache, rotatedToken.AccessToken)
		assertTokenNotCached(t, memoryCache, rotatedToken.PrevAccessToken)
	} else {
		assert.True(t, errors.Ast(rotateErr, errors.TypeUnauthenticated))
	}
	remaining, err := tokenStore.ListByUserID(ctx, token.UserID)
	require.NoError(t, err)
	assert.Empty(t, remaining)
}

func assertTokenNotCached(t *testing.T, tokenCache cache.Cache, accessToken string) {
	t.Helper()
	err := tokenCache.Get(context.Background(), emptyOrgID, accessTokenCacheKey(accessToken), new(authtypes.Token))
	if assert.Error(t, err, "access token remained cached after revocation") {
		assert.True(t, errors.Ast(err, errors.TypeNotFound))
	}
}

type blockingDeleteCache struct {
	cache.Cache
	cacheKey  string
	entered   chan struct{}
	release   chan struct{}
	blockNext atomic.Bool
}

func (cache *blockingDeleteCache) Delete(ctx context.Context, orgID valuer.UUID, cacheKey string) {
	if cacheKey == cache.cacheKey && cache.blockNext.CompareAndSwap(true, false) {
		close(cache.entered)
		<-cache.release
	}
	cache.Cache.Delete(ctx, orgID, cacheKey)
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
