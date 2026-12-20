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

func newTestSQLStore(t *testing.T) sqlstore.SQLStore {
	t.Helper()

	store, err := sqlitesqlstore.New(context.Background(), factorytest.NewSettings(), sqlstore.Config{
		Provider: "sqlite",
		Connection: sqlstore.ConnectionConfig{
			MaxOpenConns: 1,
		},
		Sqlite: sqlstore.SqliteConfig{
			Path:            filepath.Join(t.TempDir(), "test.db"),
			Mode:            "wal",
			BusyTimeout:     5 * time.Second,
			TransactionMode: "deferred",
		},
	})
	require.NoError(t, err)
	t.Cleanup(func() {
		assert.NoError(t, store.SQLDB().Close())
	})

	_, err = store.BunDB().NewCreateTable().Model((*authtypes.AuthClient)(nil)).IfNotExists().Exec(context.Background())
	require.NoError(t, err)
	_, err = store.BunDB().Exec(`CREATE UNIQUE INDEX IF NOT EXISTS uq_auth_client_org_id_name ON auth_client (org_id, name)`)
	require.NoError(t, err)
	_, err = store.BunDB().Exec(`CREATE UNIQUE INDEX IF NOT EXISTS uq_auth_client_org_id_client_id ON auth_client (org_id, client_id)`)
	require.NoError(t, err)

	return store
}

func newTestCustomClient(t *testing.T, orgID valuer.UUID, name string) *authtypes.AuthClient {
	t.Helper()

	client, err := authtypes.NewCustomAuthClient(orgID, &authtypes.PostableAuthClient{
		Name:         name,
		DisplayName:  name + " display",
		RedirectURIs: []string{"https://example.com/callback"},
		GrantTypes:   []authtypes.AuthClientGrantType{authtypes.AuthClientGrantTypeAuthorizationCode},
	}, "signozauthclient.com")
	require.NoError(t, err)
	return client
}

func newTestManagedClient(t *testing.T, orgID valuer.UUID) *authtypes.AuthClient {
	t.Helper()

	client, err := authtypes.NewManagedAuthClient(
		"signoz-mcp",
		"SigNoz MCP",
		[]string{"https://example.com/mcp/callback"},
		[]authtypes.AuthClientGrantType{authtypes.AuthClientGrantTypeAuthorizationCode, authtypes.AuthClientGrantTypeRefreshToken},
		"signozauthclient.com",
		true,
		orgID,
	)
	require.NoError(t, err)
	return client
}

func TestStoreCRUD(t *testing.T) {
	ctx := context.Background()
	store := NewStore(newTestSQLStore(t))
	orgID := valuer.GenerateUUID()
	client := newTestCustomClient(t, orgID, "lens")

	require.NoError(t, store.Create(ctx, client))

	got, err := store.Get(ctx, orgID, client.ID)
	require.NoError(t, err)
	assert.Equal(t, client.ID, got.ID)
	assert.Equal(t, client.ClientID, got.ClientID)
	assert.Equal(t, client.RedirectURIs, got.RedirectURIs)
	assert.Equal(t, client.GrantTypes, got.GrantTypes)
	assert.True(t, got.ConsentRequired)

	byName, err := store.GetByOrgIDAndName(ctx, orgID, client.Name)
	require.NoError(t, err)
	assert.Equal(t, client.ID, byName.ID)

	byClientID, err := store.GetByOrgIDAndClientID(ctx, orgID, client.ClientID)
	require.NoError(t, err)
	assert.Equal(t, client.ID, byClientID.ID)

	clients, err := store.ListByOrgID(ctx, orgID)
	require.NoError(t, err)
	require.Len(t, clients, 1)
	assert.Equal(t, client.ID, clients[0].ID)

	displayName := "Lens updated"
	enabled := true
	require.NoError(t, client.Update(&authtypes.UpdatableAuthClient{DisplayName: &displayName, Enabled: &enabled}))
	require.NoError(t, store.Update(ctx, client))

	got, err = store.Get(ctx, orgID, client.ID)
	require.NoError(t, err)
	assert.Equal(t, displayName, got.DisplayName)
	assert.True(t, got.Enabled)

	require.NoError(t, store.Delete(ctx, orgID, client.ID))

	_, err = store.Get(ctx, orgID, client.ID)
	require.Error(t, err)
	assert.True(t, errors.Ast(err, errors.TypeNotFound))
	assert.True(t, errors.Asc(err, authtypes.ErrCodeAuthClientNotFound))
}

func TestStoreUniqueIndexes(t *testing.T) {
	ctx := context.Background()
	store := NewStore(newTestSQLStore(t))
	orgID := valuer.GenerateUUID()
	client := newTestCustomClient(t, orgID, "lens")
	require.NoError(t, store.Create(ctx, client))

	duplicateName := newTestCustomClient(t, orgID, "lens")
	err := store.Create(ctx, duplicateName)
	require.Error(t, err)
	assert.True(t, errors.Ast(err, errors.TypeAlreadyExists))
	assert.True(t, errors.Asc(err, authtypes.ErrCodeAuthClientAlreadyExists))

	duplicateClientID := newTestCustomClient(t, orgID, "prism")
	duplicateClientID.ClientID = client.ClientID
	err = store.Create(ctx, duplicateClientID)
	require.Error(t, err)
	assert.True(t, errors.Ast(err, errors.TypeAlreadyExists))
	assert.True(t, errors.Asc(err, authtypes.ErrCodeAuthClientAlreadyExists))

	otherOrgClient := newTestCustomClient(t, valuer.GenerateUUID(), "lens")
	otherOrgClient.ClientID = client.ClientID
	assert.NoError(t, store.Create(ctx, otherOrgClient))
}

func TestStoreOrgIsolationAndMissingRows(t *testing.T) {
	ctx := context.Background()
	store := NewStore(newTestSQLStore(t))
	orgID := valuer.GenerateUUID()
	otherOrgID := valuer.GenerateUUID()
	client := newTestCustomClient(t, orgID, "lens")
	require.NoError(t, store.Create(ctx, client))

	_, err := store.Get(ctx, otherOrgID, client.ID)
	require.Error(t, err)
	assert.True(t, errors.Ast(err, errors.TypeNotFound))
	assert.True(t, errors.Asc(err, authtypes.ErrCodeAuthClientNotFound))

	_, err = store.GetByOrgIDAndName(ctx, otherOrgID, client.Name)
	require.Error(t, err)
	assert.True(t, errors.Asc(err, authtypes.ErrCodeAuthClientNotFound))

	_, err = store.GetByOrgIDAndClientID(ctx, otherOrgID, client.ClientID)
	require.Error(t, err)
	assert.True(t, errors.Asc(err, authtypes.ErrCodeAuthClientNotFound))

	clients, err := store.ListByOrgID(ctx, otherOrgID)
	require.NoError(t, err)
	assert.Empty(t, clients)

	client.OrgID = otherOrgID
	err = store.Update(ctx, client)
	require.Error(t, err)
	assert.True(t, errors.Ast(err, errors.TypeNotFound))
	assert.True(t, errors.Asc(err, authtypes.ErrCodeAuthClientNotFound))

	err = store.Delete(ctx, otherOrgID, client.ID)
	require.Error(t, err)
	assert.True(t, errors.Ast(err, errors.TypeNotFound))
	assert.True(t, errors.Asc(err, authtypes.ErrCodeAuthClientNotFound))

	_, err = store.Get(ctx, orgID, client.ID)
	assert.NoError(t, err)
}
