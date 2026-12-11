package implchanges

import (
	"context"
	"strings"
	"testing"

	"github.com/SigNoz/signoz/pkg/instrumentation/instrumentationtest"
	"github.com/SigNoz/signoz/pkg/statementbuilder/resourcefilter"
	qbtypes "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes/telemetrytypestest"
	"github.com/SigNoz/signoz/pkg/valuer"
	"github.com/huandu/go-sqlbuilder"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func newTestModule(t *testing.T, signal telemetrytypes.Signal) *module {
	t.Helper()
	mockMetadataStore := telemetrytypestest.NewMockMetadataStore()
	mockMetadataStore.KeysMap = map[string][]*telemetrytypes.TelemetryFieldKey{
		"service.name": {{
			Name:          "service.name",
			Signal:        signal,
			FieldContext:  telemetrytypes.FieldContextResource,
			FieldDataType: telemetrytypes.FieldDataTypeString,
		}},
		"k8s.namespace.name": {{
			Name:          "k8s.namespace.name",
			Signal:        signal,
			FieldContext:  telemetrytypes.FieldContextResource,
			FieldDataType: telemetrytypes.FieldDataTypeString,
		}},
		"http.request.method": {{
			Name:          "http.request.method",
			Signal:        signal,
			FieldContext:  telemetrytypes.FieldContextAttribute,
			FieldDataType: telemetrytypes.FieldDataTypeString,
		}},
	}
	return &module{
		telemetryMetadataStore: mockMetadataStore,
		storage:                resourcefilter.NewStorage(),
		logger:                 instrumentationtest.New().ToProviderSettings().Logger,
	}
}

func buildSQL(t *testing.T, clause *sqlbuilder.WhereClause) (string, []any) {
	t.Helper()
	sb := sqlbuilder.NewSelectBuilder()
	sb.Select("fingerprint")
	sb.From("t")
	sb.AddWhereClause(clause)
	sql, args := sb.BuildWithFlavor(sqlbuilder.ClickHouse)
	return strings.TrimSpace(sql), args
}

func TestBuildTracesDeploymentsQuery(t *testing.T) {
	sql, args := buildTracesDeploymentsQuery(sqlbuilder.NewWhereClause(), 1700000000000, 1700003600000, 1699990000)

	assert.Contains(t, sql, "FROM signoz_traces.distributed_traces_v3_resource")
	assert.Contains(t, sql, "FROM signoz_traces.distributed_signoz_index_v3 AS raw_traces")
	assert.Contains(t, sql, "argMin((raw_traces.trace_id, raw_traces.span_id), raw_traces.timestamp) AS first_ids")
	assert.Contains(t, sql, "service.name")
	assert.Contains(t, sql, "aws.ecs.task.revision")
	assert.Contains(t, sql, "aws.ecs.task.family")
	assert.Contains(t, sql, "aws.ecs.service.name")
	assert.Contains(t, sql, "faas.version")
	assert.Contains(t, sql, "faas.name")
	assert.Contains(t, sql, "deployment.environment.name")
	assert.Contains(t, sql, "deployment.environment")
	assert.Contains(t, sql, "first_seen >= t1_dt AND first_seen <= t2_dt")
	assert.NotContains(t, sql, "event_name")
	assert.Equal(t, strings.Count(sql, "?"), len(args))
	assert.Equal(t, []any{int64(1700000000000), int64(1700003600000), int64(1699990000), int64(1700000000000), int64(1700003600000)}, args)
}

func TestBuildLogsDeploymentsQuery(t *testing.T) {
	sql, args := buildLogsDeploymentsQuery(sqlbuilder.NewWhereClause(), 1700000000000, 1700003600000, 1699990000)

	assert.Contains(t, sql, "FROM signoz_logs.distributed_logs_v2_resource")
	assert.Contains(t, sql, "FROM signoz_logs.distributed_logs_v2 AS raw_logs")
	assert.Contains(t, sql, "argMin(raw_logs.id, raw_logs.timestamp) AS first_id")
	assert.Contains(t, sql, "argMin(raw_logs.attributes_string, raw_logs.timestamp) AS attributes")
	assert.Contains(t, sql, "argMin(raw_logs.event_name, raw_logs.timestamp) AS event_name")
	assert.Contains(t, sql, "first_seen >= t1_ns AND first_seen <= t2_ns")
	assert.Equal(t, strings.Count(sql, "?"), len(args))
	assert.Equal(t, []any{int64(1700000000000), int64(1700003600000), int64(1699990000), int64(1700000000000), int64(1700003600000)}, args)
}

func TestAttributeFamilyOrder(t *testing.T) {
	for _, want := range []string{
		"multiIf(simpleJSONExtractString(labels, 'service.version') != '', simpleJSONExtractString(labels, 'service.name')",
		"simpleJSONExtractString(labels, 'aws.ecs.task.revision') != ''",
		"simpleJSONExtractString(labels, 'faas.version') != '', simpleJSONExtractString(labels, 'faas.name')",
	} {
		assert.Contains(t, serviceNameExpr, want)
	}
	assert.Less(t, strings.Index(serviceNameExpr, "'service.version'"), strings.Index(serviceNameExpr, "'aws.ecs.task.revision'"))
	assert.Less(t, strings.Index(serviceNameExpr, "'aws.ecs.task.revision'"), strings.Index(serviceNameExpr, "'faas.version'"))
	assert.Less(t, strings.Index(serviceAttrExpr, "'aws.ecs.task.family'"), strings.Index(serviceAttrExpr, "'aws.ecs.service.name'"))
}

func TestBuildFilterClause(t *testing.T) {
	testCases := []struct {
		name        string
		signal      telemetrytypes.Signal
		filter      *qbtypes.Filter
		wantSQL     string
		wantArgs    []any
		wantWarning string
	}{
		{
			name:    "NilFilter_EmptyClause",
			signal:  telemetrytypes.SignalTraces,
			filter:  nil,
			wantSQL: "SELECT fingerprint FROM t",
		},
		{
			name:    "WhitespaceExpression_EmptyClause",
			signal:  telemetrytypes.SignalTraces,
			filter:  &qbtypes.Filter{Expression: "   "},
			wantSQL: "SELECT fingerprint FROM t",
		},
		{
			name:     "ResourceKey_Compiled",
			signal:   telemetrytypes.SignalTraces,
			filter:   &qbtypes.Filter{Expression: "k8s.namespace.name = 'shop'"},
			wantSQL:  "SELECT fingerprint FROM t WHERE (simpleJSONExtractString(labels, 'k8s.namespace.name') = ? AND labels LIKE ? AND labels LIKE ?)",
			wantArgs: []any{"shop", "%k8s.namespace.name%", "%k8s.namespace.name\":\"shop%"},
		},
		{
			name:        "UnknownKey_WarnsAndMatchesNothing",
			signal:      telemetrytypes.SignalTraces,
			filter:      &qbtypes.Filter{Expression: "k8s.namespace.namee = 'jobs'"},
			wantSQL:     "SELECT fingerprint FROM t",
			wantWarning: `filter key "k8s.namespace.namee" matches no resource attribute in signal "traces"`,
		},
		{
			name:        "NonResourceKey_WarnsAndMatchesNothing",
			signal:      telemetrytypes.SignalTraces,
			filter:      &qbtypes.Filter{Expression: "http.request.method = 'GET'"},
			wantSQL:     "SELECT fingerprint FROM t",
			wantWarning: `filter key "http.request.method" matches no resource attribute in signal "traces"`,
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			m := newTestModule(t, testCase.signal)
			clause, warnings, err := m.buildFilterClause(context.Background(), valuer.UUID{}, testCase.signal, testCase.filter, 1000, 2000)
			require.NoError(t, err)
			require.NotNil(t, clause)

			sql, args := buildSQL(t, clause)
			assert.Equal(t, testCase.wantSQL, sql)
			assert.Equal(t, testCase.wantArgs, args)
			if testCase.wantWarning == "" {
				assert.Empty(t, warnings)
			} else {
				require.Len(t, warnings, 1)
				assert.Equal(t, testCase.wantWarning, warnings[0])
			}
		})
	}
}

func TestBuildFilterClause_ParseError(t *testing.T) {
	m := newTestModule(t, telemetrytypes.SignalTraces)
	_, _, err := m.buildFilterClause(context.Background(), valuer.UUID{}, telemetrytypes.SignalTraces, &qbtypes.Filter{Expression: "service.name = "}, 1000, 2000)
	assert.Error(t, err)
}

func TestBuildHistoryEdge(t *testing.T) {
	assert.Equal(t, "SELECT min(seen_at_ts_bucket_start) FROM signoz_traces.distributed_traces_v3_resource", buildHistoryEdgeQuery(tracesTables))
	assert.Equal(t, "SELECT min(seen_at_ts_bucket_start) FROM signoz_logs.distributed_logs_v2_resource", buildHistoryEdgeQuery(logsTables))
	assert.Equal(t, int64(1700001800000), historyAvailableFromMs(1700000000))
}

func TestNewWarning(t *testing.T) {
	assert.Nil(t, newWarning(nil))
	warning := newWarning([]string{"a", "b", "a"})
	require.NotNil(t, warning)
	assert.Equal(t, "a b", warning.Message)
	require.Len(t, warning.Warnings, 2)
}
