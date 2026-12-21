package logpipelinetypestest

import (
	"context"
	"path/filepath"
	"testing"
	"time"

	"github.com/SigNoz/signoz/pkg/factory/factorytest"
	"github.com/SigNoz/signoz/pkg/sqlstore"
	"github.com/SigNoz/signoz/pkg/sqlstore/sqlitesqlstore"
	"github.com/SigNoz/signoz/pkg/types/logpipelinetypes"
	"github.com/stretchr/testify/require"
)

// NewSQLStore returns a SQLite store with the log_pipeline table and its unique (org_id, name) index.
func NewSQLStore(t *testing.T) sqlstore.SQLStore {
	t.Helper()
	ctx := context.Background()

	store, err := sqlitesqlstore.New(ctx, factorytest.NewSettings(), sqlstore.Config{
		Provider:   "sqlite",
		Connection: sqlstore.ConnectionConfig{MaxOpenConns: 10},
		Sqlite: sqlstore.SqliteConfig{
			Path:            filepath.Join(t.TempDir(), "test.db"),
			Mode:            "wal",
			BusyTimeout:     10 * time.Second,
			TransactionMode: "immediate",
		},
	})
	require.NoError(t, err)
	t.Cleanup(func() { _ = store.SQLDB().Close() })

	_, err = store.BunDB().NewCreateTable().Model((*logpipelinetypes.LogPipeline)(nil)).Exec(ctx)
	require.NoError(t, err)
	_, err = store.BunDB().ExecContext(ctx, `CREATE UNIQUE INDEX uq_log_pipeline_org_id_name ON log_pipeline (org_id, name)`)
	require.NoError(t, err)

	return store
}
