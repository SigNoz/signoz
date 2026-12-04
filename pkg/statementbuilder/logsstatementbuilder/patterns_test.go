package logsstatementbuilder

import (
	"context"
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

func TestStatementBuilderPatterns(t *testing.T) {
	testCases := []struct {
		name        string
		query       qbtypes.QueryBuilderQuery[qbtypes.LogAggregation]
		contains    []string
		notContains []string
		wantErr     string
	}{
		{
			name:  "NoFilter_ReadsMappingsOnly",
			query: qbtypes.QueryBuilderQuery[qbtypes.LogAggregation]{Signal: telemetrytypes.SignalLogs, Limit: 20},
			contains: []string{
				"__pattern_changes AS (SELECT from_id, argMax(to_id, window_id) AS to_id FROM signoz_logs.log_pattern_evolutions GROUP BY from_id)",
				"FROM signoz_logs.distributed_log_pattern_mappings AS m LEFT JOIN __pattern_changes AS c ON c.from_id = m.pattern_id",
				"m.timestamp >= ? AND m.timestamp < ?",
				"intDiv(m.timestamp - 1747947419000000000,",
				"xxHash64(m.log_id) % (SELECT rate FROM __pattern_rate) = 0",
				"toString(ifNull(nullIf(c.to_id, 0), m.pattern_id)) AS __pattern_id",
				"FROM signoz_logs.log_pattern_templates WHERE ts_bucket_start BETWEEN ? AND ? GROUP BY pattern_id",
			},
			notContains: []string{"__pattern_logs", "__resource_filter"},
		},
		{
			name: "Filter_KeepsMatchingLogsOnSameShardAndSample",
			query: qbtypes.QueryBuilderQuery[qbtypes.LogAggregation]{
				Signal: telemetrytypes.SignalLogs,
				Filter: &qbtypes.Filter{Expression: "service.name = 'cartservice'"},
			},
			contains: []string{
				"__pattern_logs AS (SELECT id FROM signoz_logs.logs_v2 WHERE resource_fingerprint GLOBAL IN (SELECT fingerprint FROM __resource_filter)",
				"xxHash64(id) % (SELECT rate FROM __pattern_rate) = 0",
				"m.resource_fingerprint GLOBAL IN (SELECT fingerprint FROM __resource_filter)",
				"m.log_id IN (SELECT id FROM __pattern_logs)",
			},
			notContains: []string{"GLOBAL IN (SELECT id FROM __pattern_logs)"},
		},
		{
			name:    "LimitAboveMax_Rejected",
			query:   qbtypes.QueryBuilderQuery[qbtypes.LogAggregation]{Signal: telemetrytypes.SignalLogs, Limit: qbtypes.PatternsMaxLimit + 1},
			wantErr: "pattern requests return at most",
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
			stmt, err := builder.Build(context.Background(), valuer.UUID{}, 1747947419000, 1747983448000, qbtypes.RequestTypePattern, testCase.query, nil)
			if testCase.wantErr != "" {
				require.Error(t, err)
				assert.Contains(t, err.Error(), testCase.wantErr)
				return
			}
			require.NoError(t, err)
			for _, fragment := range testCase.contains {
				assert.Contains(t, stmt.Query, fragment)
			}
			for _, fragment := range testCase.notContains {
				assert.NotContains(t, stmt.Query, fragment)
			}
		})
	}
}
