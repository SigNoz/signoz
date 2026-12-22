package impltracedetail_test

import (
	"context"
	"testing"
	"time"

	"github.com/DATA-DOG/go-sqlmock"
	cmock "github.com/SigNoz/clickhouse-go-mock"
	"github.com/SigNoz/signoz/pkg/instrumentation/instrumentationtest"
	"github.com/SigNoz/signoz/pkg/modules/tracedetail"
	"github.com/SigNoz/signoz/pkg/modules/tracedetail/impltracedetail"
	"github.com/SigNoz/signoz/pkg/types/spantypes"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestGetTraceAggregations_ExecutionTimePercentage(t *testing.T) {
	boundsColumns := []cmock.ColumnType{
		{Name: "trace_id", Type: "String"},
		{Name: "start", Type: "DateTime64(9)"},
		{Name: "end", Type: "DateTime64(9)"},
		{Name: "num_spans", Type: "UInt64"},
	}
	durationColumns := []cmock.ColumnType{{Name: "duration_ns", Type: "UInt64"}}
	fieldColumns := []cmock.ColumnType{
		{Name: "field_value", Type: "String"},
		{Name: "total_ns", Type: "UInt64"},
	}

	testCases := []struct {
		name          string
		lastSpanStart time.Time
		traceDuration time.Duration
		fields        [][]any
		expected      map[string]uint64
	}{
		{
			name:          "RootOutlivesLastSpanStart",
			lastSpanStart: testStart.Add(10 * time.Millisecond),
			traceDuration: time.Second,
			fields: [][]any{
				{"frontend", uint64(time.Second)},
				{"db", uint64(250 * time.Millisecond)},
			},
			expected: map[string]uint64{"frontend": 100, "db": 25},
		},
		{
			name:          "SingleSpan",
			lastSpanStart: testStart,
			traceDuration: time.Second,
			fields:        [][]any{{"frontend", uint64(time.Second)}},
			expected:      map[string]uint64{"frontend": 100},
		},
	}
	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			s := newTestStore(sqlmock.QueryMatcherRegexp)
			module := impltracedetail.NewModule(s.Store(), instrumentationtest.New().ToProviderSettings(), tracedetail.Config{})

			s.Mock().ExpectQueryRow("distributed_trace_summary").
				WillReturnRow(cmock.NewRow(boundsColumns, []any{testTraceID, testStart, testCase.lastSpanStart, uint64(len(testCase.fields))}))
			s.Mock().ExpectSelect("AS total_ns").
				WillReturnRows(cmock.NewRows(fieldColumns, testCase.fields))
			s.Mock().ExpectQueryRow(`max\(toUnixTimestamp64Nano\(timestamp\) \+ duration_nano\)`).
				WillReturnRow(cmock.NewRow(durationColumns, []any{uint64(testCase.traceDuration)}))

			result, err := module.GetTraceAggregations(context.Background(), testTraceID, &spantypes.PostableTraceAggregations{
				Aggregations: []spantypes.SpanAggregation{{Field: svcNameField, Aggregation: spantypes.SpanAggregationExecutionTimePercentage}},
			})
			require.NoError(t, err)

			require.Len(t, result.Aggregations, 1)
			assert.Equal(t, testCase.expected, result.Aggregations[0].Value)
			assert.NoError(t, s.Mock().ExpectationsWereMet())
		})
	}
}
