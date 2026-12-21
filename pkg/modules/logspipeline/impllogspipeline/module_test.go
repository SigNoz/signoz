package impllogspipeline

import (
	"context"
	"path/filepath"
	"sync"
	"testing"
	"time"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/factory"
	"github.com/SigNoz/signoz/pkg/factory/factorytest"
	"github.com/SigNoz/signoz/pkg/modules/logspipeline"
	"github.com/SigNoz/signoz/pkg/sqlmigration"
	"github.com/SigNoz/signoz/pkg/sqlmigrator"
	"github.com/SigNoz/signoz/pkg/sqlschema"
	"github.com/SigNoz/signoz/pkg/sqlschema/sqlitesqlschema"
	"github.com/SigNoz/signoz/pkg/sqlstore"
	"github.com/SigNoz/signoz/pkg/sqlstore/sqlitesqlstore"
	"github.com/SigNoz/signoz/pkg/types/logpipelinetypes"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes/telemetrytypestest"
	"github.com/SigNoz/signoz/pkg/valuer"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

const testUser = "user@signoz.test"

func newTestModule(t *testing.T, orgIDs ...valuer.UUID) logspipeline.Module {
	t.Helper()
	ctx := context.Background()
	settings := factorytest.NewSettings()

	sqlStore, err := sqlitesqlstore.New(ctx, settings, sqlstore.Config{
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
	t.Cleanup(func() { _ = sqlStore.SQLDB().Close() })

	_, err = sqlStore.BunDB().ExecContext(ctx, `CREATE TABLE organizations (id TEXT PRIMARY KEY)`)
	require.NoError(t, err)
	for _, orgID := range orgIDs {
		_, err = sqlStore.BunDB().ExecContext(ctx, `INSERT INTO organizations (id) VALUES (?)`, orgID)
		require.NoError(t, err)
	}

	schema, err := sqlitesqlschema.NewFactory(sqlStore).New(ctx, settings, sqlschema.Config{})
	require.NoError(t, err)
	migrations, err := sqlmigration.New(ctx, settings, sqlmigration.Config{}, factory.MustNewNamedMap(sqlmigration.NewAddLogPipelineFactory(sqlStore, schema)))
	require.NoError(t, err)
	require.NoError(t, sqlmigrator.New(ctx, settings, sqlStore, migrations, sqlmigrator.Config{Lock: sqlmigrator.Lock{Timeout: time.Minute, Interval: time.Second}}).Migrate(ctx))

	metadataStore := telemetrytypestest.NewMockMetadataStore()
	metadataStore.KeysMap = map[string][]*telemetrytypes.TelemetryFieldKey{
		"service.name": {{Name: "service.name", Signal: telemetrytypes.SignalLogs, FieldContext: telemetrytypes.FieldContextResource}},
	}

	return NewModule(sqlStore, NewStore(sqlStore), metadataStore, settings)
}

func newPostable(name string) *logpipelinetypes.PostableLogPipeline {
	enabled := true
	return &logpipelinetypes.PostableLogPipeline{
		Name:        name,
		DisplayName: name,
		Filter:      "true",
		Spec: logpipelinetypes.LogPipelineSpec{Operators: []logpipelinetypes.Operator{
			{Type: "move", Name: "a", Enabled: &enabled, Spec: map[string]any{"from": "body", "to": "attributes.body"}},
		}},
	}
}

func mustCreate(t *testing.T, module logspipeline.Module, orgID valuer.UUID, name string) *logpipelinetypes.GettableLogPipeline {
	t.Helper()
	pipeline, err := module.Create(context.Background(), orgID, testUser, newPostable(name))
	require.NoError(t, err)
	return pipeline
}

func mustList(t *testing.T, module logspipeline.Module, orgID valuer.UUID, query string) *logpipelinetypes.ListableLogPipelines {
	t.Helper()
	params := &logpipelinetypes.ListLogPipelinesParams{Query: query}
	require.NoError(t, params.Validate())
	list, err := module.List(context.Background(), orgID, params)
	require.NoError(t, err)
	return list
}

func requireOrder(t *testing.T, module logspipeline.Module, orgID valuer.UUID, names ...string) {
	t.Helper()
	got := []string{}
	for _, pipeline := range mustList(t, module, orgID, "").Pipelines {
		got = append(got, pipeline.Name)
	}
	require.Equal(t, names, got)
}

func requireErr(t *testing.T, err error, code errors.Code) {
	t.Helper()
	require.Error(t, err)
	require.True(t, errors.Asc(err, code), "got %v", err)
}

func TestCreateAndGet(t *testing.T) {
	ctx := context.Background()
	orgID, otherOrgID := valuer.GenerateUUID(), valuer.GenerateUUID()
	module := newTestModule(t, orgID, otherOrgID)

	created := mustCreate(t, module, orgID, "a")
	assert.Equal(t, logpipelinetypes.StateDisabled, created.State)
	assert.Empty(t, created.Warnings)

	got, err := module.Get(ctx, orgID, created.ID)
	require.NoError(t, err)
	assert.True(t, created.UpdatedAt.Equal(got.UpdatedAt))
	assert.Equal(t, created.Spec, got.Spec)
	assert.Equal(t, testUser, got.CreatedBy)

	_, err = module.Get(ctx, otherOrgID, created.ID)
	requireErr(t, err, logpipelinetypes.ErrCodeLogPipelineNotFound)

	_, err = module.Create(ctx, orgID, testUser, newPostable("a"))
	requireErr(t, err, logpipelinetypes.ErrCodeLogPipelineNameTaken)
	mustCreate(t, module, otherOrgID, "a")

	generated, err := module.Create(ctx, orgID, testUser, &logpipelinetypes.PostableLogPipeline{
		GenerateName: true,
		DisplayName:  "Checkout logs",
		Filter:       "true",
		Spec:         logpipelinetypes.LogPipelineSpec{Operators: []logpipelinetypes.Operator{}},
	})
	require.NoError(t, err)
	assert.Regexp(t, `^checkout-logs-[a-z0-9]{8}$`, generated.Name)
	require.Len(t, generated.Warnings, 1)
	assert.Equal(t, "spec.operators", generated.Warnings[0].Field)
}

func TestCreateAppends(t *testing.T) {
	ctx := context.Background()
	orgID := valuer.GenerateUUID()
	module := newTestModule(t, orgID)

	mustCreate(t, module, orgID, "a")
	mustCreate(t, module, orgID, "b")

	_, err := module.Create(ctx, orgID, testUser, newPostable("a"))
	requireErr(t, err, logpipelinetypes.ErrCodeLogPipelineNameTaken)

	mustCreate(t, module, orgID, "c")
	requireOrder(t, module, orgID, "a", "b", "c")
}

func TestUpdateRejectsStaleWrite(t *testing.T) {
	ctx := context.Background()
	orgID := valuer.GenerateUUID()
	module := newTestModule(t, orgID)
	created := mustCreate(t, module, orgID, "a")

	updatable := &logpipelinetypes.UpdatableLogPipeline{DisplayName: "New", Filter: "false", Spec: created.Spec, UpdatedAt: created.UpdatedAt}
	updated, err := module.Update(ctx, orgID, created.ID, "other@signoz.test", updatable)
	require.NoError(t, err)
	assert.True(t, updated.UpdatedAt.After(created.UpdatedAt))
	assert.Equal(t, "a", updated.Name)
	assert.Equal(t, logpipelinetypes.StateDisabled, updated.State)
	assert.Equal(t, testUser, updated.CreatedBy)

	_, err = module.Update(ctx, orgID, created.ID, testUser, updatable)
	requireErr(t, err, logpipelinetypes.ErrCodeLogPipelineStale)
	_, err = module.Update(ctx, orgID, valuer.GenerateUUID(), testUser, updatable)
	requireErr(t, err, logpipelinetypes.ErrCodeLogPipelineNotFound)
	_, err = module.Patch(ctx, orgID, created.ID, testUser, &logpipelinetypes.PatchableLogPipeline{State: logpipelinetypes.StateEnabled, UpdatedAt: created.UpdatedAt})
	requireErr(t, err, logpipelinetypes.ErrCodeLogPipelineStale)

	got, err := module.Get(ctx, orgID, created.ID)
	require.NoError(t, err)
	assert.Equal(t, "New", got.DisplayName)
	assert.Equal(t, "false", got.Filter)
	assert.Equal(t, "a", got.Name)
	assert.Equal(t, testUser, got.CreatedBy)
	assert.Equal(t, "other@signoz.test", got.UpdatedBy)
}

func TestUnknownFilterKeyWarns(t *testing.T) {
	orgID := valuer.GenerateUUID()
	module := newTestModule(t, orgID)

	postable := newPostable("a")
	postable.Filter = `resource["service.name"] == "checkout" and attributes["service.name"] == "x"`
	created, err := module.Create(context.Background(), orgID, testUser, postable)
	require.NoError(t, err)

	want := []logpipelinetypes.Warning{{Field: "filter", Message: `no log has had attributes["service.name"] so far`}}
	assert.Equal(t, want, created.Warnings)
	assert.Equal(t, want, mustList(t, module, orgID, "").Pipelines[0].Warnings)
}

func TestDelete(t *testing.T) {
	ctx := context.Background()
	orgID := valuer.GenerateUUID()
	module := newTestModule(t, orgID)
	first := mustCreate(t, module, orgID, "a")
	second := mustCreate(t, module, orgID, "b")
	third := mustCreate(t, module, orgID, "c")

	require.NoError(t, module.Delete(ctx, orgID, second.ID))
	requireOrder(t, module, orgID, "a", "c")

	_, err := module.Get(ctx, orgID, second.ID)
	requireErr(t, err, logpipelinetypes.ErrCodeLogPipelineNotFound)
	requireErr(t, module.Delete(ctx, orgID, second.ID), logpipelinetypes.ErrCodeLogPipelineNotFound)

	fourth := mustCreate(t, module, orgID, "b")
	requireOrder(t, module, orgID, "a", "c", "b")

	require.NoError(t, module.UpdateOrder(ctx, orgID, &logpipelinetypes.UpdatableLogPipelineOrder{IDs: []valuer.UUID{fourth.ID, first.ID, third.ID}}))
	requireOrder(t, module, orgID, "b", "a", "c")
}

func TestUpdateOrder(t *testing.T) {
	ctx := context.Background()
	orgID := valuer.GenerateUUID()
	module := newTestModule(t, orgID)
	a, b, c := mustCreate(t, module, orgID, "a"), mustCreate(t, module, orgID, "b"), mustCreate(t, module, orgID, "c")

	requireErr(t, module.UpdateOrder(ctx, orgID, &logpipelinetypes.UpdatableLogPipelineOrder{IDs: []valuer.UUID{a.ID, b.ID}}), logpipelinetypes.ErrCodeLogPipelineInvalidInput)
	requireErr(t, module.UpdateOrder(ctx, orgID, &logpipelinetypes.UpdatableLogPipelineOrder{IDs: []valuer.UUID{a.ID, b.ID, c.ID, valuer.GenerateUUID()}}), logpipelinetypes.ErrCodeLogPipelineInvalidInput)

	order := &logpipelinetypes.UpdatableLogPipelineOrder{IDs: []valuer.UUID{c.ID, a.ID, b.ID}}
	require.NoError(t, module.UpdateOrder(ctx, orgID, order))
	requireOrder(t, module, orgID, "c", "a", "b")

	// A reorder must not make an edit that started before it stale.
	_, err := module.Patch(ctx, orgID, a.ID, testUser, &logpipelinetypes.PatchableLogPipeline{State: logpipelinetypes.StateEnabled, UpdatedAt: a.UpdatedAt})
	require.NoError(t, err)

	enabled := mustList(t, module, orgID, "state = 'enabled'")
	require.Len(t, enabled.Pipelines, 1)
	assert.Equal(t, "a", enabled.Pipelines[0].Name)
}

func TestConcurrentCreates(t *testing.T) {
	orgID := valuer.GenerateUUID()
	module := newTestModule(t, orgID)

	var wg sync.WaitGroup
	errs := make([]error, 10)
	for idx := range errs {
		wg.Go(func() {
			_, errs[idx] = module.Create(context.Background(), orgID, testUser, newPostable("p"+string(rune('a'+idx))))
		})
	}
	wg.Wait()

	for _, err := range errs {
		require.NoError(t, err)
	}
	assert.Len(t, mustList(t, module, orgID, "").Pipelines, len(errs))
}

func TestListPagesAndFilters(t *testing.T) {
	ctx := context.Background()
	orgID := valuer.GenerateUUID()
	module := newTestModule(t, orgID)
	mustCreate(t, module, orgID, "alpha")
	mustCreate(t, module, orgID, "beta")
	gamma := mustCreate(t, module, orgID, "gamma")
	mustCreate(t, module, orgID, "delta")
	_, err := module.Patch(ctx, orgID, gamma.ID, testUser, &logpipelinetypes.PatchableLogPipeline{State: logpipelinetypes.StateEnabled, UpdatedAt: gamma.UpdatedAt})
	require.NoError(t, err)

	testCases := []struct {
		name          string
		params        logpipelinetypes.ListLogPipelinesParams
		expectedNames []string
		expectedTotal int64
	}{
		{name: "Page", params: logpipelinetypes.ListLogPipelinesParams{Limit: 2, Offset: 1}, expectedNames: []string{"beta", "gamma"}, expectedTotal: 4},
		{name: "PastTheEnd", params: logpipelinetypes.ListLogPipelinesParams{Offset: 10}, expectedNames: []string{}, expectedTotal: 4},
		{name: "State", params: logpipelinetypes.ListLogPipelinesParams{Query: "state = 'disabled'"}, expectedNames: []string{"alpha", "beta", "delta"}, expectedTotal: 3},
		{name: "FreeText", params: logpipelinetypes.ListLogPipelinesParams{Query: "lta"}, expectedNames: []string{"delta"}, expectedTotal: 1},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			require.NoError(t, testCase.params.Validate())
			list, err := module.List(ctx, orgID, &testCase.params)
			require.NoError(t, err)

			names := []string{}
			for _, pipeline := range list.Pipelines {
				names = append(names, pipeline.Name)
			}
			assert.Equal(t, testCase.expectedNames, names)
			assert.Equal(t, testCase.expectedTotal, list.Total)
			assert.NotEmpty(t, list.ReservedKeywords)
		})
	}

	_, err = module.List(ctx, orgID, &logpipelinetypes.ListLogPipelinesParams{Query: "owner = 'me'", Limit: 20})
	requireErr(t, err, logpipelinetypes.ErrCodeLogPipelineListFilterInvalid)
}
