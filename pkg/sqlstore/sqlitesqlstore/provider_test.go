package sqlitesqlstore

import (
	"database/sql"
	"path/filepath"
	"testing"
	"time"

	"github.com/SigNoz/signoz/pkg/factory/factorytest"
	"github.com/SigNoz/signoz/pkg/sqlstore"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestNew_IdleConnections(t *testing.T) {
	testCases := []struct {
		name         string
		maxOpenConns int
		expectedIdle int
	}{
		{name: "Limited_KeepsAll", maxOpenConns: 8, expectedIdle: 6},
		{name: "Unlimited_KeepsDriverDefault", maxOpenConns: 0, expectedIdle: 2},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			store, err := New(t.Context(), factorytest.NewSettings(), sqlstore.Config{
				Provider:   "sqlite",
				Connection: sqlstore.ConnectionConfig{MaxOpenConns: testCase.maxOpenConns},
				Sqlite: sqlstore.SqliteConfig{
					Path:            filepath.Join(t.TempDir(), "test.db"),
					Mode:            "wal",
					BusyTimeout:     time.Second,
					TransactionMode: "deferred",
				},
			})
			require.NoError(t, err)
			t.Cleanup(func() { _ = store.SQLDB().Close() })

			conns := make([]*sql.Conn, 6)
			for i := range conns {
				conns[i], err = store.SQLDB().Conn(t.Context())
				require.NoError(t, err)
			}
			for _, conn := range conns {
				require.NoError(t, conn.Close())
			}

			assert.Equal(t, testCase.expectedIdle, store.SQLDB().Stats().Idle)
		})
	}
}
