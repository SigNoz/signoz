package sqlmigration

import (
	"context"
	"fmt"
	"path/filepath"
	"testing"
	"time"

	"github.com/SigNoz/signoz/pkg/factory/factorytest"
	"github.com/SigNoz/signoz/pkg/sqlstore"
	"github.com/SigNoz/signoz/pkg/sqlstore/sqlitesqlstore"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestAddAuthClientTuples(t *testing.T) {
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

	for _, statement := range []string{
		`CREATE TABLE store (id TEXT PRIMARY KEY, name TEXT NOT NULL)`,
		`CREATE TABLE organizations (id TEXT PRIMARY KEY)`,
		`CREATE TABLE role (id TEXT PRIMARY KEY, name TEXT NOT NULL, org_id TEXT NOT NULL, type TEXT NOT NULL, transaction_groups TEXT NOT NULL)`,
		`CREATE TABLE tuple (
			store TEXT NOT NULL, object_type TEXT NOT NULL, object_id TEXT NOT NULL, relation TEXT NOT NULL,
			user_object_type TEXT NOT NULL, user_object_id TEXT NOT NULL, user_relation TEXT NOT NULL,
			user_type TEXT NOT NULL, ulid TEXT NOT NULL, inserted_at TIMESTAMP NOT NULL,
			UNIQUE (store, object_type, object_id, relation, user_object_type, user_object_id, user_relation))`,
		`CREATE TABLE changelog (
			store TEXT NOT NULL, object_type TEXT NOT NULL, object_id TEXT NOT NULL, relation TEXT NOT NULL,
			user_object_type TEXT NOT NULL, user_object_id TEXT NOT NULL, user_relation TEXT NOT NULL,
			operation INTEGER NOT NULL, ulid TEXT NOT NULL, inserted_at TIMESTAMP NOT NULL,
			UNIQUE (store, ulid, object_type))`,
	} {
		_, err := store.BunDB().ExecContext(ctx, statement)
		require.NoError(t, err)
	}

	_, err = store.BunDB().ExecContext(ctx, `INSERT INTO store (id, name) VALUES ('store-1', 'signoz')`)
	require.NoError(t, err)

	orgIDs := []string{"org-1", "org-2"}
	for _, orgID := range orgIDs {
		_, err = store.BunDB().ExecContext(ctx, `INSERT INTO organizations (id) VALUES (?)`, orgID)
		require.NoError(t, err)

		for _, roleName := range authClientMigrationManagedRoleNames {
			_, err = store.BunDB().ExecContext(ctx, `
				INSERT INTO role (id, name, org_id, type, transaction_groups)
				VALUES (?, ?, ?, 'managed', '[]')`, fmt.Sprintf("%s-%s", orgID, roleName), roleName, orgID)
			require.NoError(t, err)
		}
	}

	_, err = store.BunDB().ExecContext(ctx, `
		INSERT INTO role (id, name, org_id, type, transaction_groups)
		VALUES ('custom-admin', 'signoz-admin', 'org-1', 'custom', '[{"unchanged":true}]')`)
	require.NoError(t, err)

	migration := &addAuthClientTuples{sqlstore: store}
	require.NoError(t, migration.Up(ctx, store.BunDB()))
	require.NoError(t, migration.Up(ctx, store.BunDB()))

	var tupleCount int
	require.NoError(t, store.BunDB().QueryRowContext(ctx, `SELECT COUNT(*) FROM tuple WHERE store = 'store-1' AND object_type = 'metaresource'`).Scan(&tupleCount))
	assert.Equal(t, 10, tupleCount)

	var changelogCount int
	require.NoError(t, store.BunDB().QueryRowContext(ctx, `SELECT COUNT(*) FROM changelog WHERE store = 'store-1' AND object_type = 'metaresource'`).Scan(&changelogCount))
	assert.Equal(t, 10, changelogCount)

	expectedRoleGroups, err := newAuthClientMigrationManagedRoleGroups()
	require.NoError(t, err)

	for _, orgID := range orgIDs {
		rows, err := store.BunDB().QueryContext(ctx, `
			SELECT object_id, relation, user_object_type, user_object_id, user_relation, user_type
			FROM tuple WHERE store = 'store-1' AND object_type = 'metaresource' AND object_id = ? ORDER BY relation`, "organization/"+orgID+"/auth-client/*")
		require.NoError(t, err)

		actualRelations := make([]string, 0)
		for rows.Next() {
			var objectID, relation, userObjectType, userObjectID, userRelation, userType string
			require.NoError(t, rows.Scan(&objectID, &relation, &userObjectType, &userObjectID, &userRelation, &userType))
			assert.Equal(t, "organization/"+orgID+"/auth-client/*", objectID)
			assert.Equal(t, "role", userObjectType)
			assert.Equal(t, "organization/"+orgID+"/role/signoz-admin", userObjectID)
			assert.Equal(t, "assignee", userRelation)
			assert.Equal(t, "userset", userType)
			actualRelations = append(actualRelations, relation)
		}

		require.NoError(t, rows.Close())
		assert.Equal(t, []string{"create", "delete", "list", "read", "update"}, actualRelations)

		for _, roleName := range authClientMigrationManagedRoleNames {
			var transactionGroups string
			require.NoError(t, store.BunDB().QueryRowContext(ctx, `
				SELECT transaction_groups FROM role WHERE org_id = ? AND name = ? AND type = 'managed'`, orgID, roleName).Scan(&transactionGroups))
			assert.Equal(t, expectedRoleGroups[roleName], transactionGroups, "%s/%s", orgID, roleName)
		}
	}

	var customAdminGroups string
	require.NoError(t, store.BunDB().QueryRowContext(ctx, `SELECT transaction_groups FROM role WHERE id = 'custom-admin'`).Scan(&customAdminGroups))
	assert.JSONEq(t, `[{"unchanged":true}]`, customAdminGroups)

	assert.NoError(t, migration.Down(ctx, store.BunDB()))
}
