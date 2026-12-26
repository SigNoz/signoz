package jwttokenizer

import (
	"context"
	"sync"
	"testing"
	"time"

	"github.com/DATA-DOG/go-sqlmock"
	"github.com/SigNoz/signoz/pkg/cache"
	"github.com/SigNoz/signoz/pkg/cache/cachetest"
	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/instrumentation/instrumentationtest"
	"github.com/SigNoz/signoz/pkg/sqlstore"
	"github.com/SigNoz/signoz/pkg/sqlstore/sqlstoretest"
	"github.com/SigNoz/signoz/pkg/tokenizer"
	"github.com/SigNoz/signoz/pkg/tokenizer/tokenizerstore/sqltokenizerstore"
	"github.com/SigNoz/signoz/pkg/types/authtypes"
	"github.com/SigNoz/signoz/pkg/valuer"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func newTestProvider(t *testing.T) (tokenizer.Tokenizer, sqlmock.Sqlmock) {
	instrumentation := instrumentationtest.New()
	cache, err := cachetest.New(cache.Config{
		Memory: cache.Memory{
			NumCounters: 1000,
			MaxCost:     1 << 26,
		},
	})
	require.NoError(t, err)
	sqlstore := sqlstoretest.New(sqlstore.Config{Provider: "sqlite"}, sqlmock.QueryMatcherRegexp)
	require.NoError(t, err)

	provider, err := New(
		context.Background(),
		instrumentation.ToProviderSettings(),
		tokenizer.Config{
			Rotation: tokenizer.RotationConfig{
				Interval: 1 * time.Second,  // 1 second
				Duration: 60 * time.Second, // 60 seconds
			},
			Lifetime: tokenizer.LifetimeConfig{
				Idle: 7 * 24 * time.Hour,  // 7 days
				Max:  30 * 24 * time.Hour, // 30 days
			}},
		cache,
		sqltokenizerstore.NewStore(sqlstore),
	)
	require.NoError(t, err)

	return provider, sqlstore.Mock()
}

func TestLastObservedAt_Concurrent(t *testing.T) {
	provider, _ := newTestProvider(t)
	orgID := valuer.GenerateUUID()

	token1, err := provider.CreateToken(
		context.Background(),
		&authtypes.Identity{
			UserID: valuer.GenerateUUID(),
			OrgID:  orgID,
			Email:  valuer.MustNewEmail("test@test.com"),
		},
		map[string]string{},
		nil,
	)
	require.NoError(t, err)

	token2, err := provider.CreateToken(
		context.Background(),
		&authtypes.Identity{
			UserID: valuer.GenerateUUID(),
			OrgID:  orgID,
			Email:  valuer.MustNewEmail("test@test.com"),
		},
		map[string]string{},
		nil,
	)
	require.NoError(t, err)

	wg := sync.WaitGroup{}
	for i := 0; i < 5; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			assert.NoError(t, provider.SetLastObservedAt(context.Background(), token1.AccessToken, time.Now()))
		}()

		wg.Add(1)
		go func() {
			defer wg.Done()
			assert.NoError(t, provider.SetLastObservedAt(context.Background(), token2.AccessToken, time.Now()))
		}()
	}
	wg.Wait()
}

func TestRotateTokenIssuedToAuthClient(t *testing.T) {
	ctx := context.Background()
	provider, mock := newTestProvider(t)
	authClientID := valuer.GenerateUUID()
	identity := &authtypes.Identity{UserID: valuer.GenerateUUID(), OrgID: valuer.GenerateUUID(), Email: valuer.MustNewEmail("test@test.com")}
	mock.ExpectQuery("SELECT .+ FROM \"users\"").WillReturnRows(sqlmock.NewRows([]string{"id", "org_id", "email"}).AddRow(identity.UserID.String(), identity.OrgID.String(), identity.Email.String()))

	token, err := provider.CreateToken(ctx, identity, map[string]string{}, &authClientID)
	require.NoError(t, err)

	_, err = provider.RotateToken(ctx, token.AccessToken, token.RefreshToken)
	assert.True(t, errors.Ast(err, errors.TypeUnauthenticated))

	rotatedToken, err := provider.RotateTokenByRefreshToken(ctx, token.RefreshToken)
	require.NoError(t, err)
	assert.Equal(t, &authClientID, rotatedToken.AuthClientID)
}

func TestGetIdentityReturnsTokenIdentity(t *testing.T) {
	ctx := context.Background()
	provider, _ := newTestProvider(t)
	authClientID := valuer.GenerateUUID()
	identity := &authtypes.Identity{UserID: valuer.GenerateUUID(), OrgID: valuer.GenerateUUID(), Email: valuer.MustNewEmail("test@test.com")}

	testCases := []struct {
		name         string
		authClientID *valuer.UUID
	}{
		{name: "LoginToken", authClientID: nil},
		{name: "AuthClientToken", authClientID: &authClientID},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			token, err := provider.CreateToken(ctx, identity, map[string]string{}, testCase.authClientID)
			require.NoError(t, err)

			actualIdentity, tokenIdentity, err := provider.GetIdentity(ctx, token.AccessToken)
			require.NoError(t, err)
			assert.Equal(t, identity.UserID, actualIdentity.UserID)
			assert.Equal(t, testCase.authClientID, tokenIdentity.AuthClientID)
		})
	}
}
