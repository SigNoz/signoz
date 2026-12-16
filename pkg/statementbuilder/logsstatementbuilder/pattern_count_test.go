package logsstatementbuilder

import (
	"context"
	"strings"
	"testing"
	"time"

	"github.com/SigNoz/signoz/pkg/flagger/flaggertest"
	"github.com/SigNoz/signoz/pkg/instrumentation/instrumentationtest"
	"github.com/SigNoz/signoz/pkg/querybuilder"
	"github.com/SigNoz/signoz/pkg/statementbuilder"
	"github.com/SigNoz/signoz/pkg/telemetryschema/logstelemetryschema"
	qbtypes "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes/telemetrytypestest"
	"github.com/SigNoz/signoz/pkg/valuer"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestStatementBuilderPatternCount(t *testing.T) {
	severity := []qbtypes.GroupByKey{{TelemetryFieldKey: telemetrytypes.TelemetryFieldKey{Name: "severity_text", FieldContext: telemetrytypes.FieldContextLog}}}
	testCases := []struct {
		name        string
		requestType qbtypes.RequestType
		filter      string
		groupBy     []qbtypes.GroupByKey
		contains    []string
		notContains []string
	}{
		{
			name:        "PatternAlone_CountsMappings",
			requestType: qbtypes.RequestTypeTimeSeries,
			filter:      "pattern('auth <*>')",
			contains:    []string{"count() AS __result_0 FROM signoz_logs.distributed_log_pattern_mappings WHERE (pattern_id GLOBAL IN (", "GROUP BY ts"},
			notContains: []string{"distributed_logs_v2"},
		},
		{
			name:        "PatternWithOtherFilter_ReadsLogs",
			requestType: qbtypes.RequestTypeTimeSeries,
			filter:      "service.name = 'cart' AND pattern('auth <*>')",
			contains:    []string{"FROM signoz_logs.distributed_logs_v2", "(ts_bucket_start, resource_fingerprint) IN (SELECT DISTINCT"},
			notContains: []string{"distributed_log_pattern_mappings", ") AS b USING"},
		},
		{
			name:        "NotPatternAlone_AllLogsMinusMappings",
			requestType: qbtypes.RequestTypeTimeSeries,
			filter:      "NOT pattern('auth <*>')",
			contains: []string{
				"SELECT ts, toInt64(a.__result_0) - toInt64(b.__result_0) AS __result_0 FROM (SELECT",
				"FROM signoz_logs.distributed_logs_v2",
				"FROM signoz_logs.distributed_log_pattern_mappings",
				") AS b USING (ts)",
			},
			notContains: []string{"NOT ("},
		},
		{
			name:        "NotPatternGroupedWithRest_SubtractsPerGroup",
			requestType: qbtypes.RequestTypeTimeSeries,
			filter:      "service.name = 'cart' AND NOT pattern('auth <*>')",
			groupBy:     severity,
			contains: []string{
				"toInt64(a.__result_0) - toInt64(b.__result_0)",
				"USING (ts, `__GROUP_BY_KEY_0_severity_text`)",
				"(ts_bucket_start, resource_fingerprint) IN (SELECT DISTINCT",
			},
			notContains: []string{"NOT (", "distributed_log_pattern_mappings"},
		},
		{
			name:        "NotPatternInOr_NotRewritten",
			requestType: qbtypes.RequestTypeTimeSeries,
			filter:      "NOT pattern('auth <*>') OR service.name = 'cart'",
			contains:    []string{"NOT (id IN (SELECT log_id FROM signoz_logs.log_pattern_mappings"},
			notContains: []string{") AS b USING", "resource_fingerprint) IN (SELECT DISTINCT"},
		},
		{
			name:        "NotPatternList_NoBucketPrefilter",
			requestType: qbtypes.RequestTypeRaw,
			filter:      "NOT pattern('auth <*>')",
			contains:    []string{"NOT (id IN (SELECT log_id FROM signoz_logs.log_pattern_mappings"},
			notContains: []string{"resource_fingerprint) IN (SELECT DISTINCT"},
		},
	}

	fl := flaggertest.New(t)
	metadataStore := telemetrytypestest.NewMockMetadataStore()
	metadataStore.KeysMap = logstelemetryschema.BuildCompleteFieldKeyMap(time.Date(2024, 1, 15, 10, 0, 0, 0, time.UTC))
	storage := logstelemetryschema.NewStorage()
	builder := NewLogQueryStatementBuilder(
		instrumentationtest.New().ToProviderSettings(),
		metadataStore,
		storage,
		querybuilder.NewAggExprRewriter(instrumentationtest.New().ToProviderSettings(), nil, storage, fl, telemetrytypes.SignalLogs),
		logstelemetryschema.DefaultFullTextColumn,
		fl,
		nil,
		statementbuilder.Config{SkipResourceFingerprint: statementbuilder.SkipResourceFingerprint{Enabled: false, Threshold: 100000}},
	)

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			query := qbtypes.QueryBuilderQuery[qbtypes.LogAggregation]{
				Signal:       telemetrytypes.SignalLogs,
				StepInterval: qbtypes.Step{Duration: time.Minute},
				Filter:       &qbtypes.Filter{Expression: testCase.filter},
				GroupBy:      testCase.groupBy,
			}
			if testCase.requestType == qbtypes.RequestTypeTimeSeries {
				query.Aggregations = []qbtypes.LogAggregation{{Expression: "count()"}}
			} else {
				query.Limit = 100
			}
			stmt, err := builder.Build(context.Background(), valuer.UUID{}, 1747947419000, 1747983448000, testCase.requestType, query, nil)
			require.NoError(t, err)
			assert.Equal(t, strings.Count(stmt.Query, "?"), len(stmt.Args))
			for _, fragment := range testCase.contains {
				assert.Contains(t, stmt.Query, fragment)
			}
			for _, fragment := range testCase.notContains {
				assert.NotContains(t, stmt.Query, fragment)
			}
		})
	}
}
