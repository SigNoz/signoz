package sqlmigration

import (
	"context"
	"path/filepath"
	"testing"
	"time"

	"github.com/SigNoz/signoz/pkg/factory/factorytest"
	"github.com/SigNoz/signoz/pkg/sqlschema"
	"github.com/SigNoz/signoz/pkg/sqlschema/sqlitesqlschema"
	"github.com/SigNoz/signoz/pkg/sqlstore"
	"github.com/SigNoz/signoz/pkg/sqlstore/sqlitesqlstore"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestAddAuthClientUp(t *testing.T) {
	ctx := context.Background()
	store, err := sqlitesqlstore.New(ctx, factorytest.NewSettings(), sqlstore.Config{
		Provider: "sqlite",
		Connection: sqlstore.ConnectionConfig{
			MaxOpenConns: 5,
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

	_, err = store.BunDB().Exec(`CREATE TABLE organizations (id TEXT PRIMARY KEY)`)
	require.NoError(t, err)

	schema, err := sqlitesqlschema.New(ctx, factorytest.NewSettings(), sqlschema.Config{}, store)
	require.NoError(t, err)
	migration := &addAuthClient{sqlstore: store, sqlschema: schema}

	require.NoError(t, migration.Up(ctx, store.BunDB()))
	require.NoError(t, migration.Up(ctx, store.BunDB()))
	require.NoError(t, migration.Down(ctx, store.BunDB()))

	table, _, err := schema.GetTable(ctx, "auth_client")
	require.NoError(t, err)
	assert.Len(t, table.Columns, 12)
	for _, column := range table.Columns {
		assert.False(t, column.Nullable, "%s must not be nullable", column.Name)
		assert.Empty(t, column.Default, "%s must not have a default", column.Name)
	}

	require.NotNil(t, table.PrimaryKeyConstraint)
	assert.Equal(t, []sqlschema.ColumnName{"id"}, table.PrimaryKeyConstraint.ColumnNames)

	require.Len(t, table.ForeignKeyConstraints, 1)
	assert.Equal(t, sqlschema.ColumnName("org_id"), table.ForeignKeyConstraints[0].ReferencingColumnName)
	assert.Equal(t, sqlschema.TableName("organizations"), table.ForeignKeyConstraints[0].ReferencedTableName)
	assert.Equal(t, sqlschema.ColumnName("id"), table.ForeignKeyConstraints[0].ReferencedColumnName)

	indices, err := schema.GetIndices(ctx, "auth_client")
	require.NoError(t, err)
	indexNames := make(map[string]struct{}, len(indices))
	for _, index := range indices {
		indexNames[index.Name()] = struct{}{}
	}
	assert.Contains(t, indexNames, "uq_auth_client_org_id_name")
	assert.Contains(t, indexNames, "uq_auth_client_org_id_client_id")

	_, err = store.SQLDB().ExecContext(ctx, `INSERT INTO organizations (id) VALUES ('org-one'), ('org-two')`)
	require.NoError(t, err)

	insertClient := func(id, name, clientID, orgID string) error {
		_, err := store.SQLDB().ExecContext(ctx, `
			INSERT INTO auth_client (
				id, type, name, display_name, client_id, redirect_uris, grant_types,
				consent_required, enabled, org_id, created_at, updated_at
			) VALUES (?, 'custom', ?, ?, ?, '["https://example.com/callback"]',
				'["authorization_code"]', TRUE, FALSE, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
			)`, id, name, name, clientID, orgID)
		return err
	}

	require.NoError(t, insertClient("client-one", "lens", "client-id", "org-one"))
	assert.Error(t, insertClient("client-two", "lens", "other-client-id", "org-one"))
	assert.Error(t, insertClient("client-three", "prism", "client-id", "org-one"))
	assert.NoError(t, insertClient("client-four", "lens", "client-id", "org-two"))
	assert.Error(t, insertClient("client-five", "canvas", "unknown-org-client-id", "missing-org"))

	var onDelete string
	require.NoError(t, store.SQLDB().QueryRowContext(ctx, `SELECT on_delete FROM pragma_foreign_key_list('auth_client')`).Scan(&onDelete))
	assert.Equal(t, "NO ACTION", onDelete)
}
