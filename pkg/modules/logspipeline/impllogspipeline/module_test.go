package impllogspipeline

import (
	"context"
	"testing"
	"time"

	"github.com/DATA-DOG/go-sqlmock"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/factory/factorytest"
	"github.com/SigNoz/signoz/pkg/modules/logspipeline"
	"github.com/SigNoz/signoz/pkg/sqlstore"
	"github.com/SigNoz/signoz/pkg/sqlstore/sqlstoretest"
	"github.com/SigNoz/signoz/pkg/types/logpipelinetypes"
	"github.com/SigNoz/signoz/pkg/types/logpipelinetypes/logpipelinetypestest"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes/telemetrytypestest"
	"github.com/SigNoz/signoz/pkg/valuer"
)

func newTestModule() (logspipeline.Module, *logpipelinetypestest.StoreTest) {
	sqlStore := sqlstoretest.New(sqlstore.Config{Provider: "sqlite"}, sqlmock.QueryMatcherRegexp)
	store := NewStore(sqlStore)
	metadataStore := telemetrytypestest.NewMockMetadataStore()
	metadataStore.KeysMap = map[string][]*telemetrytypes.TelemetryFieldKey{
		"service.name": {{Name: "service.name", Signal: telemetrytypes.SignalLogs, FieldContext: telemetrytypes.FieldContextResource}},
	}

	return NewModule(sqlStore, store, metadataStore, factorytest.NewSettings()), logpipelinetypestest.New(store, sqlStore.Mock())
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

func newStored(orgID valuer.UUID, name string, position int) *logpipelinetypes.LogPipeline {
	pipeline := logpipelinetypes.NewLogPipeline(orgID, "user@signoz.test", newPostable(name))
	pipeline.CreatedAt = pipeline.CreatedAt.Truncate(time.Microsecond)
	pipeline.UpdatedAt = pipeline.CreatedAt
	pipeline.Position = position
	return pipeline
}

func TestCreate(t *testing.T) {
	ctx := context.Background()
	orgID := valuer.GenerateUUID()
	stored := newStored(orgID, "checkout", 3)

	testCases := []struct {
		name             string
		postable         *logpipelinetypes.PostableLogPipeline
		stored           *logpipelinetypes.LogPipeline
		expectedWarnings []logpipelinetypes.Warning
	}{
		{name: "Created", postable: newPostable("checkout"), stored: stored, expectedWarnings: []logpipelinetypes.Warning{}},
		{
			name: "UnknownFilterKey_Warns",
			postable: func() *logpipelinetypes.PostableLogPipeline {
				postable := newPostable("payments")
				postable.Filter = `resource["service.name"] == "payments" and attributes["service.name"] == "x"`
				return postable
			}(),
			stored: func() *logpipelinetypes.LogPipeline {
				pipeline := newStored(orgID, "payments", 0)
				pipeline.Filter = `resource["service.name"] == "payments" and attributes["service.name"] == "x"`
				return pipeline
			}(),
			expectedWarnings: []logpipelinetypes.Warning{{Field: "filter", Message: `no log has had attributes["service.name"] so far`}},
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			module, storeTest := newTestModule()
			storeTest.ExpectCreate(testCase.stored)

			created, err := module.Create(ctx, orgID, "user@signoz.test", testCase.postable)
			require.NoError(t, err)
			assert.Equal(t, testCase.stored.ID, created.ID)
			assert.Equal(t, testCase.stored.Name, created.Name)
			assert.Equal(t, logpipelinetypes.StateDisabled, created.State)
			assert.Equal(t, "user@signoz.test", created.CreatedBy)
			assert.True(t, testCase.stored.UpdatedAt.Equal(created.UpdatedAt))
			assert.Equal(t, testCase.expectedWarnings, created.Warnings)
			assert.NoError(t, storeTest.AssertExpectations())
		})
	}
}

func TestCreate_NameTaken(t *testing.T) {
	module, storeTest := newTestModule()
	storeTest.ExpectCreateError(errors.Newf(errors.TypeInternal, errors.CodeInternal, "UNIQUE constraint failed: log_pipeline.org_id, log_pipeline.name"))

	_, err := module.Create(context.Background(), valuer.GenerateUUID(), "user@signoz.test", newPostable("checkout"))
	require.Error(t, err)
	assert.True(t, errors.Asc(err, logpipelinetypes.ErrCodeLogPipelineNameTaken), "got %v", err)
	assert.NoError(t, storeTest.AssertExpectations())
}

func TestGet(t *testing.T) {
	orgID := valuer.GenerateUUID()
	stored := newStored(orgID, "checkout", 0)
	stored.Filter = `attributes["unseen.key"] == "x"`

	testCases := []struct {
		name         string
		stored       *logpipelinetypes.LogPipeline
		expectedCode errors.Code
	}{
		{name: "Found", stored: stored},
		{name: "NotFound", expectedCode: logpipelinetypes.ErrCodeLogPipelineNotFound},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			module, storeTest := newTestModule()
			storeTest.ExpectGet(orgID, stored.ID, testCase.stored)

			got, err := module.Get(context.Background(), orgID, stored.ID)
			if testCase.expectedCode != (errors.Code{}) {
				require.Error(t, err)
				assert.True(t, errors.Asc(err, testCase.expectedCode), "got %v", err)
			} else {
				require.NoError(t, err)
				assert.Equal(t, stored.Name, got.Name)
				assert.Equal(t, stored.Spec, got.Spec)
				assert.Empty(t, got.Warnings)
			}
			assert.NoError(t, storeTest.AssertExpectations())
		})
	}
}

func TestUpdate(t *testing.T) {
	orgID := valuer.GenerateUUID()
	stored := newStored(orgID, "checkout", 0)
	updated := newStored(orgID, "checkout", 0)
	updated.ID = stored.ID
	updated.DisplayName = "New"
	updated.Description = "Parses checkout logs."
	updated.State = logpipelinetypes.StateEnabled
	updated.UpdatedBy = "other@signoz.test"
	updated.UpdatedAt = stored.UpdatedAt.Add(time.Second)

	testCases := []struct {
		name         string
		expect       func(*logpipelinetypestest.StoreTest)
		expectedCode errors.Code
	}{
		{name: "Updated", expect: func(storeTest *logpipelinetypestest.StoreTest) { storeTest.ExpectUpdate(orgID, stored.ID, updated) }},
		{
			name: "Stale",
			expect: func(storeTest *logpipelinetypestest.StoreTest) {
				storeTest.ExpectUpdate(orgID, stored.ID, nil)
				storeTest.ExpectGet(orgID, stored.ID, stored)
			},
			expectedCode: logpipelinetypes.ErrCodeLogPipelineStale,
		},
		{
			name: "NotFound",
			expect: func(storeTest *logpipelinetypestest.StoreTest) {
				storeTest.ExpectUpdate(orgID, stored.ID, nil)
				storeTest.ExpectGet(orgID, stored.ID, nil)
			},
			expectedCode: logpipelinetypes.ErrCodeLogPipelineNotFound,
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			module, storeTest := newTestModule()
			testCase.expect(storeTest)

			got, err := module.Update(context.Background(), orgID, stored.ID, "other@signoz.test", &logpipelinetypes.UpdatableLogPipeline{DisplayName: "New", Description: "Parses checkout logs.", Filter: "true", Spec: stored.Spec, State: logpipelinetypes.StateEnabled, UpdatedAt: stored.UpdatedAt})
			if testCase.expectedCode != (errors.Code{}) {
				require.Error(t, err)
				assert.True(t, errors.Asc(err, testCase.expectedCode), "got %v", err)
			} else {
				require.NoError(t, err)
				assert.Equal(t, "New", got.DisplayName)
				assert.Equal(t, "Parses checkout logs.", got.Description)
				assert.Equal(t, logpipelinetypes.StateEnabled, got.State)
				assert.Equal(t, "checkout", got.Name)
				assert.Equal(t, "user@signoz.test", got.CreatedBy)
				assert.Equal(t, "other@signoz.test", got.UpdatedBy)
			}
			assert.NoError(t, storeTest.AssertExpectations())
		})
	}
}

func TestDelete(t *testing.T) {
	orgID, id := valuer.GenerateUUID(), valuer.GenerateUUID()

	testCases := []struct {
		name         string
		rowsAffected int64
		expectedCode errors.Code
	}{
		{name: "Deleted", rowsAffected: 1},
		{name: "NotFound", rowsAffected: 0, expectedCode: logpipelinetypes.ErrCodeLogPipelineNotFound},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			module, storeTest := newTestModule()
			storeTest.ExpectDelete(orgID, id, testCase.rowsAffected)

			err := module.Delete(context.Background(), orgID, id)
			if testCase.expectedCode != (errors.Code{}) {
				require.Error(t, err)
				assert.True(t, errors.Asc(err, testCase.expectedCode), "got %v", err)
			} else {
				require.NoError(t, err)
			}
			assert.NoError(t, storeTest.AssertExpectations())
		})
	}
}

func TestUpdateOrder(t *testing.T) {
	orgID := valuer.MustNewUUID("0196f0a0-0000-7000-8000-000000000000")
	a := valuer.MustNewUUID("0196f0a0-0000-7000-8000-00000000000a")
	b := valuer.MustNewUUID("0196f0a0-0000-7000-8000-00000000000b")
	c := valuer.MustNewUUID("0196f0a0-0000-7000-8000-00000000000c")
	// c sits after a gap left by a delete.
	newPipelines := func() []*logpipelinetypes.LogPipeline {
		pipelines := []*logpipelinetypes.LogPipeline{newStored(orgID, "a", 0), newStored(orgID, "b", 1), newStored(orgID, "c", 3)}
		pipelines[0].ID, pipelines[1].ID, pipelines[2].ID = a, b, c
		return pipelines
	}

	reordered := `WITH "moves" ("id", "from_position", "to_position") AS (VALUES ` +
		`('0196f0a0-0000-7000-8000-00000000000c', 3, 0), ` +
		`('0196f0a0-0000-7000-8000-00000000000a', 0, 1), ` +
		`('0196f0a0-0000-7000-8000-00000000000b', 1, 2)) ` +
		`UPDATE "log_pipeline" AS "log_pipeline" SET position = moves.to_position FROM moves ` +
		`WHERE (log_pipeline.org_id = '0196f0a0-0000-7000-8000-000000000000') AND (log_pipeline.id = moves.id) AND (log_pipeline.position = moves.from_position)`

	testCases := []struct {
		name         string
		ids          []valuer.UUID
		query        string
		rowsAffected int64
		expectedCode errors.Code
	}{
		{name: "Reordered", ids: []valuer.UUID{c, a, b}, query: reordered, rowsAffected: 3},
		{
			name: "SameOrder_ClosesGap",
			ids:  []valuer.UUID{a, b, c},
			query: `WITH "moves" ("id", "from_position", "to_position") AS (VALUES ('0196f0a0-0000-7000-8000-00000000000c', 3, 2)) ` +
				`UPDATE "log_pipeline" AS "log_pipeline" SET position = moves.to_position FROM moves ` +
				`WHERE (log_pipeline.org_id = '0196f0a0-0000-7000-8000-000000000000') AND (log_pipeline.id = moves.id) AND (log_pipeline.position = moves.from_position)`,
			rowsAffected: 1,
		},
		{name: "ReorderedConcurrently", ids: []valuer.UUID{c, a, b}, query: reordered, rowsAffected: 2, expectedCode: logpipelinetypes.ErrCodeLogPipelineStale},
		{name: "MissingID", ids: []valuer.UUID{a, b}, expectedCode: logpipelinetypes.ErrCodeLogPipelineInvalidInput},
		{name: "UnknownID", ids: []valuer.UUID{a, b, c, valuer.GenerateUUID()}, expectedCode: logpipelinetypes.ErrCodeLogPipelineInvalidInput},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			module, storeTest := newTestModule()
			storeTest.ExpectListByOrgID(orgID, newPipelines()...)
			if testCase.query != "" {
				storeTest.ExpectUpdatePositions(testCase.query, testCase.rowsAffected)
			}

			err := module.UpdateOrder(context.Background(), orgID, &logpipelinetypes.UpdatableLogPipelineOrder{IDs: testCase.ids})
			if testCase.expectedCode != (errors.Code{}) {
				require.Error(t, err)
				assert.True(t, errors.Asc(err, testCase.expectedCode), "got %v", err)
			} else {
				require.NoError(t, err)
			}
			assert.NoError(t, storeTest.AssertExpectations())
		})
	}
}

func TestList(t *testing.T) {
	orgID := valuer.GenerateUUID()
	alpha, beta := newStored(orgID, "alpha", 0), newStored(orgID, "beta", 1)

	testCases := []struct {
		name          string
		params        logpipelinetypes.ListLogPipelinesParams
		expect        func(*logpipelinetypestest.StoreTest)
		expectedNames []string
		expectedTotal int64
	}{
		{
			name:          "Page",
			params:        logpipelinetypes.ListLogPipelinesParams{Limit: 2, Offset: 1},
			expect:        func(storeTest *logpipelinetypestest.StoreTest) { storeTest.ExpectList(orgID, "", 4, alpha, beta) },
			expectedNames: []string{"alpha", "beta"},
			expectedTotal: 4,
		},
		{
			name:   "PastTheEnd_Counts",
			params: logpipelinetypes.ListLogPipelinesParams{Offset: 10},
			expect: func(storeTest *logpipelinetypestest.StoreTest) {
				storeTest.ExpectList(orgID, "", 0)
				storeTest.ExpectCount(4)
			},
			expectedNames: []string{},
			expectedTotal: 4,
		},
		{
			name:   "State",
			params: logpipelinetypes.ListLogPipelinesParams{Query: "state = 'disabled'"},
			expect: func(storeTest *logpipelinetypestest.StoreTest) {
				storeTest.ExpectList(orgID, `.+log_pipeline\.state = 'disabled'`, 2, alpha, beta)
			},
			expectedNames: []string{"alpha", "beta"},
			expectedTotal: 2,
		},
		{
			name:   "FreeText",
			params: logpipelinetypes.ListLogPipelinesParams{Query: "lph"},
			expect: func(storeTest *logpipelinetypestest.StoreTest) {
				storeTest.ExpectList(orgID, `.+log_pipeline\.name.+%lph%`, 1, alpha)
			},
			expectedNames: []string{"alpha"},
			expectedTotal: 1,
		},
		{
			name:          "Empty",
			expect:        func(storeTest *logpipelinetypestest.StoreTest) { storeTest.ExpectList(orgID, "", 0) },
			expectedNames: []string{},
			expectedTotal: 0,
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			module, storeTest := newTestModule()
			testCase.expect(storeTest)
			require.NoError(t, testCase.params.Validate())

			list, err := module.List(context.Background(), orgID, &testCase.params)
			require.NoError(t, err)
			names := []string{}
			for _, pipeline := range list.Pipelines {
				names = append(names, pipeline.Name)
			}
			assert.Equal(t, testCase.expectedNames, names)
			assert.Equal(t, testCase.expectedTotal, list.Total)
			assert.NotEmpty(t, list.ReservedKeywords)
			assert.NoError(t, storeTest.AssertExpectations())
		})
	}
}

func TestList_UnknownKey(t *testing.T) {
	module, storeTest := newTestModule()

	_, err := module.List(context.Background(), valuer.GenerateUUID(), &logpipelinetypes.ListLogPipelinesParams{Query: "owner = 'me'", Limit: 20})
	require.Error(t, err)
	assert.True(t, errors.Asc(err, logpipelinetypes.ErrCodeLogPipelineListFilterInvalid), "got %v", err)
	assert.NoError(t, storeTest.AssertExpectations())
}
