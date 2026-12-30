package sqlsnipperstore

import (
	"path/filepath"
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/factory/factorytest"
	"github.com/SigNoz/signoz/pkg/sqlmigration"
	"github.com/SigNoz/signoz/pkg/sqlschema"
	"github.com/SigNoz/signoz/pkg/sqlschema/sqlitesqlschema"
	"github.com/SigNoz/signoz/pkg/sqlstore"
	"github.com/SigNoz/signoz/pkg/sqlstore/sqlitesqlstore"
	"github.com/SigNoz/signoz/pkg/types/snippertypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

func newTestStore(t *testing.T) (snippertypes.Store, valuer.UUID, valuer.UUID) {
	t.Helper()

	ctx := t.Context()
	settings := factorytest.NewSettings()

	sqlStore, err := sqlitesqlstore.New(ctx, settings, sqlstore.Config{
		Provider: "sqlite",
		Connection: sqlstore.ConnectionConfig{
			MaxOpenConns: 1,
		},
		Sqlite: sqlstore.SqliteConfig{
			Path:            filepath.Join(t.TempDir(), "snip_test.db"),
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

	orgA := valuer.GenerateUUID()
	orgB := valuer.GenerateUUID()
	_, err = sqlStore.BunDB().ExecContext(ctx, `INSERT INTO organizations (id) VALUES (?), (?)`, orgA.StringValue(), orgB.StringValue())
	require.NoError(t, err)

	return NewStore(sqlStore), orgA, orgB
}

func TestCreateOrGet(t *testing.T) {
	store, orgA, orgB := newTestStore(t)
	ctx := t.Context()

	first, err := snippertypes.NewSnip(orgA, snippertypes.SourceUser, "/logs/logs-explorer?panelTypes=list#compositeQuery=abc")
	require.NoError(t, err)

	created, err := store.CreateOrGet(ctx, first)
	require.NoError(t, err)
	assert.Equal(t, first.ID, created.ID)
	assert.Equal(t, "/logs/logs-explorer", created.Path)
	assert.Equal(t, "panelTypes=list", created.Query)
	assert.Equal(t, "compositeQuery=abc", created.Fragment)

	fetched, err := store.GetByID(ctx, orgA, created.ID)
	require.NoError(t, err)
	assert.Equal(t, created.ID, fetched.ID)
	assert.Equal(t, created.URL(), fetched.URL())

	duplicate, err := snippertypes.NewSnip(orgA, snippertypes.SourceUser, "/logs/logs-explorer?panelTypes=list#compositeQuery=abc")
	require.NoError(t, err)
	later := created.LastSeenAt.Add(time.Hour)
	duplicate.Touch(later)

	deduped, err := store.CreateOrGet(ctx, duplicate)
	require.NoError(t, err)
	assert.Equal(t, created.ID, deduped.ID)
	assert.True(t, deduped.LastSeenAt.Equal(later))
	assert.True(t, deduped.CreatedAt.Equal(created.CreatedAt))

	pathOnly, err := snippertypes.NewSnip(orgA, snippertypes.SourceUser, "/traces-explorer")
	require.NoError(t, err)
	storedPathOnly, err := store.CreateOrGet(ctx, pathOnly)
	require.NoError(t, err)
	assert.Empty(t, storedPathOnly.Query)
	assert.Empty(t, storedPathOnly.Fragment)

	systemSnip, err := snippertypes.NewSnip(orgA, snippertypes.SourceSystem, "/logs/logs-explorer?panelTypes=list#compositeQuery=abc")
	require.NoError(t, err)
	storedSystem, err := store.CreateOrGet(ctx, systemSnip)
	require.NoError(t, err)
	assert.NotEqual(t, created.ID, storedSystem.ID)

	otherOrgSnip, err := snippertypes.NewSnip(orgB, snippertypes.SourceUser, "/logs/logs-explorer?panelTypes=list#compositeQuery=abc")
	require.NoError(t, err)
	storedOtherOrg, err := store.CreateOrGet(ctx, otherOrgSnip)
	require.NoError(t, err)
	assert.NotEqual(t, created.ID, storedOtherOrg.ID)

	_, err = store.GetByID(ctx, orgB, created.ID)
	require.Error(t, err)
	assert.True(t, errors.Ast(err, errors.TypeNotFound))
}

func TestUpdate(t *testing.T) {
	store, orgA, _ := newTestStore(t)
	ctx := t.Context()

	snip, err := snippertypes.NewSnip(orgA, snippertypes.SourceUser, "/metrics-explorer?tab=summary")
	require.NoError(t, err)
	stored, err := store.CreateOrGet(ctx, snip)
	require.NoError(t, err)

	touchedAt := stored.LastSeenAt.Add(2 * time.Hour)
	stored.Touch(touchedAt)
	stored.Path = "/should-not-persist"
	require.NoError(t, store.Update(ctx, orgA, stored))

	reloaded, err := store.GetByID(ctx, orgA, stored.ID)
	require.NoError(t, err)
	assert.True(t, reloaded.LastSeenAt.Equal(touchedAt))
	assert.Equal(t, "/metrics-explorer", reloaded.Path)
}

func TestListExpiredIDsAndDeleteMany(t *testing.T) {
	store, orgA, orgB := newTestStore(t)
	ctx := t.Context()
	now := time.Now().UTC().Truncate(time.Second)

	insertWithLastSeen := func(orgID valuer.UUID, source snippertypes.Source, rawURL string, lastSeen time.Time) *snippertypes.Snip {
		snip, err := snippertypes.NewSnip(orgID, source, rawURL)
		require.NoError(t, err)
		snip.Touch(lastSeen)
		stored, err := store.CreateOrGet(ctx, snip)
		require.NoError(t, err)
		return stored
	}

	oldest := insertWithLastSeen(orgA, snippertypes.SourceUser, "/logs/a", now.Add(-72*time.Hour))
	older := insertWithLastSeen(orgA, snippertypes.SourceUser, "/logs/b", now.Add(-48*time.Hour))
	fresh := insertWithLastSeen(orgA, snippertypes.SourceUser, "/logs/c", now.Add(-1*time.Hour))
	systemOld := insertWithLastSeen(orgA, snippertypes.SourceSystem, "/logs/d", now.Add(-72*time.Hour))
	otherOrgOld := insertWithLastSeen(orgB, snippertypes.SourceUser, "/logs/e", now.Add(-72*time.Hour))

	cutoff := now.Add(-24 * time.Hour)

	limited, err := store.ListExpiredIDs(ctx, orgA, snippertypes.SourceUser, cutoff, 1)
	require.NoError(t, err)
	assert.Equal(t, []valuer.UUID{oldest.ID}, limited)

	expired, err := store.ListExpiredIDs(ctx, orgA, snippertypes.SourceUser, cutoff, 10)
	require.NoError(t, err)
	assert.Equal(t, []valuer.UUID{oldest.ID, older.ID}, expired)

	require.NoError(t, store.DeleteMany(ctx, orgA, nil))
	require.NoError(t, store.DeleteMany(ctx, orgA, []valuer.UUID{oldest.ID, older.ID, otherOrgOld.ID}))

	_, err = store.GetByID(ctx, orgA, oldest.ID)
	assert.True(t, errors.Ast(err, errors.TypeNotFound))

	_, err = store.GetByID(ctx, orgA, fresh.ID)
	assert.NoError(t, err)

	_, err = store.GetByID(ctx, orgA, systemOld.ID)
	assert.NoError(t, err)

	_, err = store.GetByID(ctx, orgB, otherOrgOld.ID)
	assert.NoError(t, err)
}
