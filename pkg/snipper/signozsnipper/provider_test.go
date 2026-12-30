package signozsnipper

import (
	"bytes"
	"log/slog"
	"path/filepath"
	"sync"
	"testing"
	"time"

	"github.com/DATA-DOG/go-sqlmock"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/factory/factorytest"
	"github.com/SigNoz/signoz/pkg/snipper"
	"github.com/SigNoz/signoz/pkg/snipper/snipperstore/sqlsnipperstore"
	"github.com/SigNoz/signoz/pkg/sqlmigration"
	"github.com/SigNoz/signoz/pkg/sqlschema"
	"github.com/SigNoz/signoz/pkg/sqlschema/sqlitesqlschema"
	"github.com/SigNoz/signoz/pkg/sqlstore"
	"github.com/SigNoz/signoz/pkg/sqlstore/sqlitesqlstore"
	"github.com/SigNoz/signoz/pkg/sqlstore/sqlstoretest"
	"github.com/SigNoz/signoz/pkg/types/snippertypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

func newTestProvider(t *testing.T) (snipper.Snipper, valuer.UUID) {
	t.Helper()

	ctx := t.Context()
	settings := factorytest.NewSettings()

	sqlStore, err := sqlitesqlstore.New(ctx, settings, sqlstore.Config{
		Provider: "sqlite",
		Connection: sqlstore.ConnectionConfig{
			MaxOpenConns: 1,
		},
		Sqlite: sqlstore.SqliteConfig{
			Path:            filepath.Join(t.TempDir(), "snipper_test.db"),
			Mode:            "wal",
			BusyTimeout:     5 * time.Second,
			TransactionMode: "deferred",
		},
	})
	require.NoError(t, err)
	t.Cleanup(func() { _ = sqlStore.SQLDB().Close() })

	_, err = sqlStore.BunDB().ExecContext(ctx, `CREATE TABLE IF NOT EXISTS organizations (id TEXT PRIMARY KEY)`)
	require.NoError(t, err)

	schema, err := sqlitesqlschema.New(ctx, settings, sqlschema.Config{}, sqlStore)
	require.NoError(t, err)

	migration, err := sqlmigration.NewAddSnipFactory(schema).New(ctx, settings, sqlmigration.Config{})
	require.NoError(t, err)
	require.NoError(t, migration.Up(ctx, sqlStore.BunDB()))

	orgID := valuer.GenerateUUID()
	_, err = sqlStore.BunDB().ExecContext(ctx, `INSERT INTO organizations (id) VALUES (?)`, orgID.StringValue())
	require.NoError(t, err)

	svc, err := New(ctx, settings, snipper.Config{}, sqlsnipperstore.NewStore(sqlStore))
	require.NoError(t, err)

	return svc, orgID
}

func TestCreateAndGetByID(t *testing.T) {
	svc, orgID := newTestProvider(t)
	ctx := t.Context()

	first, err := svc.Create(ctx, orgID, snippertypes.SourceUser, "/logs/logs-explorer?b=2&a=1#compositeQuery=xyz")
	require.NoError(t, err)

	second, err := svc.Create(ctx, orgID, snippertypes.SourceUser, "/logs/logs-explorer?a=1&b=2#compositeQuery=xyz")
	require.NoError(t, err)
	assert.Equal(t, first.ID, second.ID)

	resolved, err := svc.GetByID(ctx, orgID, first.ID)
	require.NoError(t, err)
	assert.Equal(t, first.ID, resolved.ID)
	assert.Equal(t, "/logs/logs-explorer", resolved.Path)
	assert.Equal(t, "a=1&b=2", resolved.Query)
	assert.Equal(t, "compositeQuery=xyz", resolved.Fragment)
	assert.False(t, resolved.LastSeenAt.Before(first.LastSeenAt))
}

func TestCreateConcurrentDuplicate(t *testing.T) {
	svc, orgID := newTestProvider(t)
	ctx := t.Context()

	const workers = 8
	ids := make([]valuer.UUID, workers)
	errs := make([]error, workers)

	var wg sync.WaitGroup
	wg.Add(workers)
	for i := range workers {
		go func(idx int) {
			defer wg.Done()
			snip, err := svc.Create(ctx, orgID, snippertypes.SourceUser, "/traces-explorer?panelTypes=list#compositeQuery=same")
			if err != nil {
				errs[idx] = err
				return
			}
			ids[idx] = snip.ID
		}(i)
	}
	wg.Wait()

	for i := range workers {
		require.NoError(t, errs[i])
		assert.Equal(t, ids[0], ids[i])
	}
}

func TestGetByIDUpdateFailureLogsAndReturnsSnip(t *testing.T) {
	var logBuf bytes.Buffer
	settings := factorytest.NewSettings()
	settings.Logger = slog.New(slog.NewTextHandler(&logBuf, &slog.HandlerOptions{Level: slog.LevelWarn}))

	mockSQLStore := sqlstoretest.New(sqlstore.Config{Provider: "sqlite"}, sqlmock.QueryMatcherRegexp)
	svc, err := New(t.Context(), settings, snipper.Config{}, sqlsnipperstore.NewStore(mockSQLStore))
	require.NoError(t, err)

	orgID := valuer.GenerateUUID()
	snipID := valuer.GenerateUUID()
	now := time.Now().UTC().Truncate(time.Second)

	rows := sqlmock.NewRows([]string{"id", "created_at", "updated_at", "org_id", "source", "content_hash", "path", "query", "fragment", "last_seen_at"}).
		AddRow(snipID.StringValue(), now, now, orgID.StringValue(), "user", "abc123", "/logs/logs-explorer", "panelTypes=list", "", now)

	mockSQLStore.Mock().ExpectQuery(`SELECT .* FROM "snip"`).WillReturnRows(rows)
	mockSQLStore.Mock().ExpectExec(`UPDATE "snip"`).WillReturnError(errors.NewInternalf(errors.CodeInternal, "database is locked"))

	snip, err := svc.GetByID(t.Context(), orgID, snipID)
	require.NoError(t, err)
	assert.Equal(t, snipID, snip.ID)
	assert.Equal(t, "/logs/logs-explorer", snip.Path)
	assert.Contains(t, logBuf.String(), "failed to update snip last_seen_at")
	assert.NoError(t, mockSQLStore.Mock().ExpectationsWereMet())
}

func TestStartAndStop(t *testing.T) {
	svc, _ := newTestProvider(t)

	done := make(chan error, 1)
	go func() {
		done <- svc.Start(t.Context())
	}()

	require.NoError(t, svc.Stop(t.Context()))

	select {
	case err := <-done:
		assert.NoError(t, err)
	case <-time.After(time.Second):
		t.Fatal("Start did not return after Stop")
	}
}
