package implauthclient

import (
	"context"
	"path/filepath"
	"testing"
	"time"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/factory/factorytest"
	"github.com/SigNoz/signoz/pkg/sqlstore"
	"github.com/SigNoz/signoz/pkg/sqlstore/sqlitesqlstore"
	"github.com/SigNoz/signoz/pkg/types/authtypes"
	"github.com/SigNoz/signoz/pkg/valuer"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestStore_GetAndListByClientID(t *testing.T) {
	ctx := context.Background()
	sqlStore := newAuthClientTestStore(t)
	store := NewStore(sqlStore)
	firstOrgID := valuer.GenerateUUID()
	secondOrgID := valuer.GenerateUUID()

	firstClient, err := authtypes.NewManagedAuthClient(firstOrgID, "mcp", "SigNoz MCP", []string{"https://client.example/callback"}, []string{authtypes.AuthClientGrantTypeAuthorizationCode}, "signozauthclient.com")
	require.NoError(t, err)
	secondClient, err := authtypes.NewManagedAuthClient(secondOrgID, "mcp", "SigNoz MCP", []string{"https://other.example/callback"}, []string{authtypes.AuthClientGrantTypeAuthorizationCode}, "signozauthclient.com")
	require.NoError(t, err)
	_, err = sqlStore.BunDB().NewInsert().Model(firstClient).Exec(ctx)
	require.NoError(t, err)
	_, err = sqlStore.BunDB().NewInsert().Model(secondClient).Exec(ctx)
	require.NoError(t, err)

	clients, err := store.ListByClientID(ctx, firstClient.ClientID)
	require.NoError(t, err)
	require.Len(t, clients, 2)
	assert.ElementsMatch(t, []valuer.UUID{firstOrgID, secondOrgID}, []valuer.UUID{clients[0].OrgID, clients[1].OrgID})

	client, err := store.Get(ctx, secondOrgID, secondClient.ID)
	require.NoError(t, err)
	assert.Equal(t, secondClient.ID, client.ID)
	assert.Equal(t, secondClient.RedirectURIs, client.RedirectURIs)
	assert.Equal(t, secondClient.GrantTypes, client.GrantTypes)

	_, err = store.Get(ctx, firstOrgID, secondClient.ID)
	assert.True(t, errors.Ast(err, errors.TypeNotFound))
	assert.True(t, errors.Asc(err, authtypes.ErrCodeAuthClientNotFound))

	clients, err = store.ListByClientID(ctx, "unknown.signozauthclient.com")
	require.NoError(t, err)
	assert.Empty(t, clients)
}

func newAuthClientTestStore(t *testing.T) sqlstore.SQLStore {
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

	_, err = store.BunDB().NewCreateTable().Model((*authtypes.AuthClient)(nil)).IfNotExists().Exec(context.Background())
	require.NoError(t, err)
	return store
}
