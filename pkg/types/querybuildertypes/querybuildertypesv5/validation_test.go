package querybuildertypesv5

import (
	"encoding/json"
	"fmt"
	"strings"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/types/metrictypes"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

func contains(s, substr string) bool {
	return strings.Contains(s, substr)
}

func TestQueryRangeRequest_ValidateAllQueriesNotDisabled(t *testing.T) {
	tests := []struct {
		name    string
		request QueryRangeRequest
		wantErr bool
		errMsg  string
	}{
		{
			name: "all queries disabled should return error",
			request: QueryRangeRequest{
				Start:       1640995200000,
				End:         1640998800000,
				RequestType: RequestTypeTimeSeries,
				CompositeQuery: CompositeQuery{
					Queries: []QueryEnvelope{
						{
							Type: QueryTypeBuilder,
							Spec: QueryBuilderQuery[MetricAggregation]{
								Name:     "A",
								Disabled: true,
								Aggregations: []MetricAggregation{
									{
										MetricName:       "test",
										TimeAggregation:  metrictypes.TimeAggregationAvg,
										SpaceAggregation: metrictypes.SpaceAggregationMax,
									},
								},
								Signal: telemetrytypes.SignalMetrics,
							},
						},
						{
							Type: QueryTypeBuilder,
							Spec: QueryBuilderQuery[LogAggregation]{
								Name:     "B",
								Disabled: true,
								Aggregations: []LogAggregation{
									{
										Expression: "count()",
									},
								},
								Signal: telemetrytypes.SignalLogs,
							},
						},
					},
				},
			},
			wantErr: true,
			errMsg:  "all queries are disabled - at least one query must be enabled",
		},
		{
			name: "mixed disabled and enabled queries should pass",
			request: QueryRangeRequest{
				Start:       1640995200000,
				End:         1640998800000,
				RequestType: RequestTypeTimeSeries,
				CompositeQuery: CompositeQuery{
					Queries: []QueryEnvelope{
						{
							Type: QueryTypeBuilder,
							Spec: QueryBuilderQuery[MetricAggregation]{
								Name:     "A",
								Disabled: true,
								Aggregations: []MetricAggregation{
									{
										MetricName:       "test",
										TimeAggregation:  metrictypes.TimeAggregationAvg,
										SpaceAggregation: metrictypes.SpaceAggregationMax,
									},
								},
								Signal: telemetrytypes.SignalMetrics,
							},
						},
						{
							Type: QueryTypeBuilder,
							Spec: QueryBuilderQuery[LogAggregation]{
								Name:     "B",
								Disabled: false,
								Signal:   telemetrytypes.SignalLogs,
								Aggregations: []LogAggregation{
									{
										Expression: "count()",
									},
								},
							},
						},
					},
				},
			},
			wantErr: false,
		},
		{
			name: "all queries enabled should pass",
			request: QueryRangeRequest{
				Start:       1640995200000,
				End:         1640998800000,
				RequestType: RequestTypeTimeSeries,
				CompositeQuery: CompositeQuery{
					Queries: []QueryEnvelope{
						{
							Type: QueryTypeBuilder,
							Spec: QueryBuilderQuery[LogAggregation]{
								Name:     "A",
								Disabled: false,
								Signal:   telemetrytypes.SignalLogs,
								Aggregations: []LogAggregation{
									{
										Expression: "count()",
									},
								},
							},
						},
						{
							Type: QueryTypeBuilder,
							Spec: QueryBuilderQuery[LogAggregation]{
								Name:     "B",
								Disabled: false,
								Signal:   telemetrytypes.SignalLogs,
								Aggregations: []LogAggregation{
									{
										Expression: "sum(duration)",
									},
								},
							},
						},
					},
				},
			},
			wantErr: false,
		},
		{
			name: "all formula queries disabled should return error",
			request: QueryRangeRequest{
				Start:       1640995200000,
				End:         1640998800000,
				RequestType: RequestTypeTimeSeries,
				CompositeQuery: CompositeQuery{
					Queries: []QueryEnvelope{
						{
							Type: QueryTypeFormula,
							Spec: QueryBuilderFormula{
								Name:       "F1",
								Expression: "A + B",
								Disabled:   true,
							},
						},
						{
							Type: QueryTypeFormula,
							Spec: QueryBuilderFormula{
								Name:       "F2",
								Expression: "A * 2",
								Disabled:   true,
							},
						},
					},
				},
			},
			wantErr: true,
			errMsg:  "all queries are disabled - at least one query must be enabled",
		},
		{
			name: "all PromQL queries disabled should return error",
			request: QueryRangeRequest{
				Start:       1640995200000,
				End:         1640998800000,
				RequestType: RequestTypeTimeSeries,
				CompositeQuery: CompositeQuery{
					Queries: []QueryEnvelope{
						{
							Type: QueryTypePromQL,
							Spec: PromQuery{
								Name:     "P1",
								Query:    "up",
								Disabled: true,
							},
						},
						{
							Type: QueryTypePromQL,
							Spec: PromQuery{
								Name:     "P2",
								Query:    "rate(http_requests_total[5m])",
								Disabled: true,
							},
						},
					},
				},
			},
			wantErr: true,
			errMsg:  "all queries are disabled - at least one query must be enabled",
		},
		{
			name: "mixed query types with all disabled should return error",
			request: QueryRangeRequest{
				Start:       1640995200000,
				End:         1640998800000,
				RequestType: RequestTypeTimeSeries,
				CompositeQuery: CompositeQuery{
					Queries: []QueryEnvelope{
						{
							Type: QueryTypeBuilder,
							Spec: QueryBuilderQuery[MetricAggregation]{
								Name:     "A",
								Disabled: true,
								Aggregations: []MetricAggregation{
									{
										MetricName:       "test",
										TimeAggregation:  metrictypes.TimeAggregationAvg,
										SpaceAggregation: metrictypes.SpaceAggregationMax,
									},
								},
								Signal: telemetrytypes.SignalMetrics,
							},
						},
						{
							Type: QueryTypeFormula,
							Spec: QueryBuilderFormula{
								Name:       "F1",
								Expression: "A + 1",
								Disabled:   true,
							},
						},
						{
							Type: QueryTypePromQL,
							Spec: PromQuery{
								Name:     "P1",
								Query:    "up",
								Disabled: true,
							},
						},
					},
				},
			},
			wantErr: true,
			errMsg:  "all queries are disabled - at least one query must be enabled",
		},
		{
			name: "single disabled query should return error",
			request: QueryRangeRequest{
				Start:       1640995200000,
				End:         1640998800000,
				RequestType: RequestTypeTimeSeries,
				CompositeQuery: CompositeQuery{
					Queries: []QueryEnvelope{
						{
							Type: QueryTypeBuilder,
							Spec: QueryBuilderQuery[LogAggregation]{
								Name:     "A",
								Disabled: true,
								Aggregations: []LogAggregation{
									{
										Expression: "sum(duration)",
									},
								},
								Signal: telemetrytypes.SignalLogs,
							},
						},
					},
				},
			},
			wantErr: true,
			errMsg:  "all queries are disabled - at least one query must be enabled",
		},
		{
			name: "single enabled query should pass",
			request: QueryRangeRequest{
				Start:       1640995200000,
				End:         1640998800000,
				RequestType: RequestTypeTimeSeries,
				CompositeQuery: CompositeQuery{
					Queries: []QueryEnvelope{
						{
							Type: QueryTypeBuilder,
							Spec: QueryBuilderQuery[LogAggregation]{
								Name:     "A",
								Disabled: false,
								Signal:   telemetrytypes.SignalLogs,
								Aggregations: []LogAggregation{
									{
										Expression: "count()",
									},
								},
							},
						},
					},
				},
			},
			wantErr: false,
		},
		{
			name: "all ClickHouse queries disabled should return error",
			request: QueryRangeRequest{
				Start:       1640995200000,
				End:         1640998800000,
				RequestType: RequestTypeTimeSeries,
				CompositeQuery: CompositeQuery{
					Queries: []QueryEnvelope{
						{
							Type: QueryTypeClickHouseSQL,
							Spec: ClickHouseQuery{
								Name:     "CH1",
								Query:    "SELECT count() FROM logs",
								Disabled: true,
							},
						},
					},
				},
			},
			wantErr: true,
			errMsg:  "all queries are disabled - at least one query must be enabled",
		},
		{
			name: "all trace operator queries disabled should return error",
			request: QueryRangeRequest{
				Start:       1640995200000,
				End:         1640998800000,
				RequestType: RequestTypeTimeSeries,
				CompositeQuery: CompositeQuery{
					Queries: []QueryEnvelope{
						{
							Type: QueryTypeTraceOperator,
							Spec: QueryBuilderTraceOperator{
								Name:       "TO1",
								Expression: "count()",
								Disabled:   true,
							},
						},
					},
				},
			},
			wantErr: true,
			errMsg:  "all queries are disabled - at least one query must be enabled",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			err := tt.request.Validate()
			if tt.wantErr {
				if err == nil {
					t.Errorf("QueryRangeRequest.Validate() expected error but got none")
					return
				}
				if tt.errMsg != "" && !contains(err.Error(), tt.errMsg) {
					t.Errorf("QueryRangeRequest.Validate() error = %v, want to contain %v", err.Error(), tt.errMsg)
				}
			} else {
				if err != nil {
					t.Errorf("QueryRangeRequest.Validate() unexpected error = %v", err)
				}
			}
		})
	}
}

func TestQueryRangeRequest_ValidateCompositeQuery(t *testing.T) {
	tests := []struct {
		name    string
		request QueryRangeRequest
		wantErr bool
		errMsg  string
	}{
		{
			name: "empty composite query should return error",
			request: QueryRangeRequest{
				Start:       1640995200000,
				End:         1640998800000,
				RequestType: RequestTypeTimeSeries,
				CompositeQuery: CompositeQuery{
					Queries: []QueryEnvelope{},
				},
			},
			wantErr: true,
			errMsg:  "at least one query is required",
		},
		{
			name: "duplicate builder query names should return error",
			request: QueryRangeRequest{
				Start:       1640995200000,
				End:         1640998800000,
				RequestType: RequestTypeTimeSeries,
				CompositeQuery: CompositeQuery{
					Queries: []QueryEnvelope{
						{
							Type: QueryTypeBuilder,
							Spec: QueryBuilderQuery[LogAggregation]{
								Name:     "A",
								Disabled: true,
								Aggregations: []LogAggregation{
									{
										Expression: "count()",
									},
								},
								Signal: telemetrytypes.SignalLogs,
							},
						},
						{
							Type: QueryTypeBuilder,
							Spec: QueryBuilderQuery[TraceAggregation]{
								Name:     "A",
								Disabled: true,
								Aggregations: []TraceAggregation{
									{
										Expression: "count()",
									},
								},
								Signal: telemetrytypes.SignalTraces,
							},
						},
					},
				},
			},
			wantErr: true,
			errMsg:  "duplicate query name 'A'",
		},
		{
			name: "duplicate names across log and metric builder queries should return error",
			request: QueryRangeRequest{
				Start:       1640995200000,
				End:         1640998800000,
				RequestType: RequestTypeTimeSeries,
				CompositeQuery: CompositeQuery{
					Queries: []QueryEnvelope{
						{
							Type: QueryTypeBuilder,
							Spec: QueryBuilderQuery[LogAggregation]{
								Name:     "X",
								Disabled: true,
								Aggregations: []LogAggregation{
									{
										Expression: "count()",
									},
								},
								Signal: telemetrytypes.SignalLogs,
							},
						},
						{
							Type: QueryTypeBuilder,
							Spec: QueryBuilderQuery[MetricAggregation]{
								Name:     "X",
								Disabled: true,
								Aggregations: []MetricAggregation{
									{
										MetricName:       "test",
										TimeAggregation:  metrictypes.TimeAggregationAvg,
										SpaceAggregation: metrictypes.SpaceAggregationMax,
									},
								},
								Signal: telemetrytypes.SignalMetrics,
							},
						},
					},
				},
			},
			wantErr: true,
			errMsg:  "duplicate query name 'X'",
		},
		{
			name: "same name on formula and builder should not conflict",
			request: QueryRangeRequest{
				Start:       1640995200000,
				End:         1640998800000,
				RequestType: RequestTypeTimeSeries,
				CompositeQuery: CompositeQuery{
					Queries: []QueryEnvelope{
						{
							Type: QueryTypeBuilder,
							Spec: QueryBuilderQuery[LogAggregation]{
								Name:   "A",
								Signal: telemetrytypes.SignalLogs,
								Aggregations: []LogAggregation{
									{
										Expression: "count()",
									},
								},
							},
						},
						{
							Type: QueryTypeFormula,
							Spec: QueryBuilderFormula{
								Name:       "A",
								Expression: "A + 1",
							},
						},
					},
				},
			},
			wantErr: false,
		},
		{
			name: "formula with empty expression should return error",
			request: QueryRangeRequest{
				Start:       1640995200000,
				End:         1640998800000,
				RequestType: RequestTypeTimeSeries,
				CompositeQuery: CompositeQuery{
					Queries: []QueryEnvelope{
						{
							Type: QueryTypeFormula,
							Spec: QueryBuilderFormula{
								Name:       "F1",
								Expression: "",
							},
						},
					},
				},
			},
			wantErr: true,
			errMsg:  "expression cannot be blank",
		},
		{
			name: "Formula_NegativeLimit_Rejected",
			request: QueryRangeRequest{
				Start:       1640995200000,
				End:         1640998800000,
				RequestType: RequestTypeTimeSeries,
				CompositeQuery: CompositeQuery{
					Queries: []QueryEnvelope{
						{
							Type: QueryTypeFormula,
							Spec: QueryBuilderFormula{
								Name:       "F1",
								Expression: "A * 2",
								Limit:      -5,
							},
						},
					},
				},
			},
			wantErr: true,
			errMsg:  "invalid formula 'F1': limit must be non-negative, got -5",
		},
		{
			name: "promql with empty query should return error",
			request: QueryRangeRequest{
				Start:       1640995200000,
				End:         1640998800000,
				RequestType: RequestTypeTimeSeries,
				CompositeQuery: CompositeQuery{
					Queries: []QueryEnvelope{
						{
							Type: QueryTypePromQL,
							Spec: PromQuery{
								Name:  "P1",
								Query: "",
							},
						},
					},
				},
			},
			wantErr: true,
			errMsg:  "PromQL query is required",
		},
		{
			name: "clickhouse with empty query should return error",
			request: QueryRangeRequest{
				Start:       1640995200000,
				End:         1640998800000,
				RequestType: RequestTypeTimeSeries,
				CompositeQuery: CompositeQuery{
					Queries: []QueryEnvelope{
						{
							Type: QueryTypeClickHouseSQL,
							Spec: ClickHouseQuery{
								Name:  "CH1",
								Query: "",
							},
						},
					},
				},
			},
			wantErr: true,
			errMsg:  "ClickHouse SQL query is required",
		},
		{
			name: "trace operator with empty expression should return error",
			request: QueryRangeRequest{
				Start:       1640995200000,
				End:         1640998800000,
				RequestType: RequestTypeTimeSeries,
				CompositeQuery: CompositeQuery{
					Queries: []QueryEnvelope{
						{
							Type: QueryTypeTraceOperator,
							Spec: QueryBuilderTraceOperator{
								Name:       "TO1",
								Expression: "",
							},
						},
					},
				},
			},
			wantErr: true,
			errMsg:  "expression is required",
		},
		{
			name: "valid promql query should pass",
			request: QueryRangeRequest{
				Start:       1640995200000,
				End:         1640998800000,
				RequestType: RequestTypeTimeSeries,
				CompositeQuery: CompositeQuery{
					Queries: []QueryEnvelope{
						{
							Type: QueryTypePromQL,
							Spec: PromQuery{
								Name:  "P1",
								Query: "up",
							},
						},
					},
				},
			},
			wantErr: false,
		},
		{
			name: "valid clickhouse query should pass",
			request: QueryRangeRequest{
				Start:       1640995200000,
				End:         1640998800000,
				RequestType: RequestTypeTimeSeries,
				CompositeQuery: CompositeQuery{
					Queries: []QueryEnvelope{
						{
							Type: QueryTypeClickHouseSQL,
							Spec: ClickHouseQuery{
								Name:  "CH1",
								Query: "SELECT count() FROM logs",
							},
						},
					},
				},
			},
			wantErr: false,
		},
		{
			name: "valid mixed queries with unique builder names should pass",
			request: QueryRangeRequest{
				Start:       1640995200000,
				End:         1640998800000,
				RequestType: RequestTypeTimeSeries,
				CompositeQuery: CompositeQuery{
					Queries: []QueryEnvelope{
						{
							Type: QueryTypeBuilder,
							Spec: QueryBuilderQuery[LogAggregation]{
								Name:   "A",
								Signal: telemetrytypes.SignalLogs,
								Aggregations: []LogAggregation{
									{
										Expression: "count()",
									},
								},
							},
						},
						{
							Type: QueryTypeBuilder,
							Spec: QueryBuilderQuery[TraceAggregation]{
								Name:   "B",
								Signal: telemetrytypes.SignalTraces,
								Aggregations: []TraceAggregation{
									{Expression: "count()"},
								},
							},
						},
						{
							Type: QueryTypePromQL,
							Spec: PromQuery{
								Name:  "C",
								Query: "up",
							},
						},
					},
				},
			},
			wantErr: false,
		},
		{
			name: "raw request with metric query should return error",
			request: QueryRangeRequest{
				Start:       1640995200000,
				End:         1640998800000,
				RequestType: RequestTypeRaw,
				CompositeQuery: CompositeQuery{
					Queries: []QueryEnvelope{
						{
							Type: QueryTypeBuilder,
							Spec: QueryBuilderQuery[MetricAggregation]{
								Name:         "A",
								Disabled:     true,
								Signal:       telemetrytypes.SignalMetrics,
								Aggregations: []MetricAggregation{},
							},
						},
						{
							Type: QueryTypeFormula,
							Spec: QueryBuilderFormula{
								Name:       "F1",
								Expression: "A",
							},
						},
					},
				},
			},
			wantErr: true,
			errMsg:  "raw request type is not supported for metric queries",
		},
		{
			name: "Raw_EmptyOrderKey_Rejected",
			request: QueryRangeRequest{
				Start:       1640995200000,
				End:         1640998800000,
				RequestType: RequestTypeRaw,
				CompositeQuery: CompositeQuery{
					Queries: []QueryEnvelope{
						{
							Type: QueryTypeBuilder,
							Spec: QueryBuilderQuery[LogAggregation]{
								Name:   "B",
								Signal: telemetrytypes.SignalLogs,
								Order: []OrderBy{
									{Key: OrderByKey{TelemetryFieldKey: telemetrytypes.TelemetryFieldKey{Name: "timestamp"}}, Direction: OrderDirectionDesc},
									{Key: OrderByKey{TelemetryFieldKey: telemetrytypes.TelemetryFieldKey{Name: ""}}, Direction: OrderDirectionAsc},
								},
							},
						},
					},
				},
			},
			wantErr: true,
			errMsg:  "invalid query 'B': invalid empty key name for order by clause #2 in query 'B'",
		},
		{
			name: "timeseries request with group by timestamp should return error",
			request: QueryRangeRequest{
				Start:       1640995200000,
				End:         1640998800000,
				RequestType: RequestTypeTimeSeries,
				CompositeQuery: CompositeQuery{
					Queries: []QueryEnvelope{
						{
							Type: QueryTypeBuilder,
							Spec: QueryBuilderQuery[LogAggregation]{
								Name:   "A",
								Signal: telemetrytypes.SignalLogs,
								Aggregations: []LogAggregation{
									{Expression: "count()"},
								},
								GroupBy: []GroupByKey{
									{TelemetryFieldKey: telemetrytypes.TelemetryFieldKey{Name: "timestamp"}},
								},
							},
						},
					},
				},
			},
			wantErr: true,
			errMsg:  "group by on timestamp is not allowed",
		},
		{
			name: "scalar request with group by timestamp should pass",
			request: QueryRangeRequest{
				Start:       1640995200000,
				End:         1640998800000,
				RequestType: RequestTypeScalar,
				CompositeQuery: CompositeQuery{
					Queries: []QueryEnvelope{
						{
							Type: QueryTypeBuilder,
							Spec: QueryBuilderQuery[LogAggregation]{
								Name:   "A",
								Signal: telemetrytypes.SignalLogs,
								Aggregations: []LogAggregation{
									{Expression: "count()"},
								},
								GroupBy: []GroupByKey{
									{TelemetryFieldKey: telemetrytypes.TelemetryFieldKey{Name: "timestamp"}},
								},
							},
						},
					},
				},
			},
			wantErr: false,
		},
		{
			name: "raw request with log query without aggregations should pass",
			request: QueryRangeRequest{
				Start:       1640995200000,
				End:         1640998800000,
				RequestType: RequestTypeRaw,
				CompositeQuery: CompositeQuery{
					Queries: []QueryEnvelope{
						{
							Type: QueryTypeBuilder,
							Spec: QueryBuilderQuery[LogAggregation]{
								Name:         "A",
								Signal:       telemetrytypes.SignalLogs,
								Aggregations: []LogAggregation{},
							},
						},
					},
				},
			},
			wantErr: false,
		},
		{
			name: "scalar request with metric query without reduceTo should return error",
			request: QueryRangeRequest{
				Start:       1640995200000,
				End:         1640998800000,
				RequestType: RequestTypeScalar,
				CompositeQuery: CompositeQuery{
					Queries: []QueryEnvelope{
						{
							Type: QueryTypeBuilder,
							Spec: QueryBuilderQuery[MetricAggregation]{
								Name:   "A",
								Signal: telemetrytypes.SignalMetrics,
								Aggregations: []MetricAggregation{
									{MetricName: "test_metric", SpaceAggregation: metrictypes.SpaceAggregationSum},
								},
							},
						},
					},
				},
			},
			wantErr: true,
			errMsg:  "reduceTo is required",
		},
		{
			name: "scalar request with metric query with invalid reduceTo should return error",
			request: QueryRangeRequest{
				Start:       1640995200000,
				End:         1640998800000,
				RequestType: RequestTypeScalar,
				CompositeQuery: CompositeQuery{
					Queries: []QueryEnvelope{
						{
							Type: QueryTypeBuilder,
							Spec: QueryBuilderQuery[MetricAggregation]{
								Name:   "A",
								Signal: telemetrytypes.SignalMetrics,
								Aggregations: []MetricAggregation{
									{MetricName: "test_metric", SpaceAggregation: metrictypes.SpaceAggregationSum, ReduceTo: ReduceTo{valuer.NewString("p99")}},
								},
							},
						},
					},
				},
			},
			wantErr: true,
			errMsg:  "invalid reduceTo",
		},
		{
			name: "scalar request with metric query with reduceTo should pass",
			request: QueryRangeRequest{
				Start:       1640995200000,
				End:         1640998800000,
				RequestType: RequestTypeScalar,
				CompositeQuery: CompositeQuery{
					Queries: []QueryEnvelope{
						{
							Type: QueryTypeBuilder,
							Spec: QueryBuilderQuery[MetricAggregation]{
								Name:   "A",
								Signal: telemetrytypes.SignalMetrics,
								Aggregations: []MetricAggregation{
									{MetricName: "test_metric", SpaceAggregation: metrictypes.SpaceAggregationSum, ReduceTo: ReduceToLast},
								},
							},
						},
					},
				},
			},
			wantErr: false,
		},
		{
			name: "timeseries request with metric query without reduceTo should pass",
			request: QueryRangeRequest{
				Start:       1640995200000,
				End:         1640998800000,
				RequestType: RequestTypeTimeSeries,
				CompositeQuery: CompositeQuery{
					Queries: []QueryEnvelope{
						{
							Type: QueryTypeBuilder,
							Spec: QueryBuilderQuery[MetricAggregation]{
								Name:   "A",
								Signal: telemetrytypes.SignalMetrics,
								Aggregations: []MetricAggregation{
									{MetricName: "test_metric", SpaceAggregation: metrictypes.SpaceAggregationSum},
								},
							},
						},
					},
				},
			},
			wantErr: false,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			err := tt.request.Validate()
			if tt.wantErr {
				if err == nil {
					t.Errorf("Validate() expected error but got none")
					return
				}
				if tt.errMsg != "" && !contains(err.Error(), tt.errMsg) {
					t.Errorf("Validate() error = %v, want to contain %v", err.Error(), tt.errMsg)
				}
			} else {
				if err != nil {
					t.Errorf("Validate() unexpected error = %v", err)
				}
			}
		})
	}
}

func TestValidateQueryEnvelope(t *testing.T) {
	tests := []struct {
		name        string
		envelope    QueryEnvelope
		requestType RequestType
		wantErr     bool
		errMsg      string
	}{
		{
			name: "valid builder query with trace aggregation",
			envelope: QueryEnvelope{
				Type: QueryTypeBuilder,
				Spec: QueryBuilderQuery[TraceAggregation]{
					Name:   "A",
					Signal: telemetrytypes.SignalTraces,
					Aggregations: []TraceAggregation{
						{Expression: "count()"},
					},
				},
			},
			requestType: RequestTypeTimeSeries,
			wantErr:     false,
		},
		{
			name: "valid formula with expression",
			envelope: QueryEnvelope{
				Type: QueryTypeFormula,
				Spec: QueryBuilderFormula{
					Name:       "F1",
					Expression: "A + B",
				},
			},
			requestType: RequestTypeTimeSeries,
			wantErr:     false,
		},
		{
			name: "formula with empty expression should fail",
			envelope: QueryEnvelope{
				Type: QueryTypeFormula,
				Spec: QueryBuilderFormula{
					Name:       "F1",
					Expression: "",
				},
			},
			requestType: RequestTypeTimeSeries,
			wantErr:     true,
			errMsg:      "expression cannot be blank",
		},
		{
			name: "valid join spec",
			envelope: QueryEnvelope{
				Type: QueryTypeJoin,
				Spec: QueryBuilderJoin{
					Name: "J1",
				},
			},
			requestType: RequestTypeTimeSeries,
			wantErr:     false,
		},
		{
			name: "valid trace operator",
			envelope: QueryEnvelope{
				Type: QueryTypeTraceOperator,
				Spec: QueryBuilderTraceOperator{
					Name:       "TO1",
					Expression: "count()",
				},
			},
			requestType: RequestTypeTimeSeries,
			wantErr:     false,
		},
		{
			name: "trace operator with empty expression should fail",
			envelope: QueryEnvelope{
				Type: QueryTypeTraceOperator,
				Spec: QueryBuilderTraceOperator{
					Name:       "TO1",
					Expression: "",
				},
			},
			requestType: RequestTypeTimeSeries,
			wantErr:     true,
			errMsg:      "expression is required",
		},
		{
			name: "promql with empty query should fail",
			envelope: QueryEnvelope{
				Type: QueryTypePromQL,
				Spec: PromQuery{
					Name:  "P1",
					Query: "",
				},
			},
			requestType: RequestTypeTimeSeries,
			wantErr:     true,
			errMsg:      "PromQL query is required",
		},
		{
			name: "clickhouse with empty query should fail",
			envelope: QueryEnvelope{
				Type: QueryTypeClickHouseSQL,
				Spec: ClickHouseQuery{
					Name:  "CH1",
					Query: "",
				},
			},
			requestType: RequestTypeTimeSeries,
			wantErr:     true,
			errMsg:      "ClickHouse SQL query is required",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			err := validateQueryEnvelope(tt.envelope)
			if tt.wantErr {
				if err == nil {
					t.Errorf("validateQueryEnvelope() expected error but got none")
					return
				}
				if tt.errMsg != "" && !contains(err.Error(), tt.errMsg) {
					t.Errorf("validateQueryEnvelope() error = %v, want to contain %v", err.Error(), tt.errMsg)
				}
			} else {
				if err != nil {
					t.Errorf("validateQueryEnvelope() unexpected error = %v", err)
				}
			}
		})
	}
}

func TestQueryEnvelope_Helpers(t *testing.T) {
	t.Run("queryName", func(t *testing.T) {
		tests := []struct {
			name     string
			envelope QueryEnvelope
			want     string
		}{
			{
				name:     "trace builder query",
				envelope: QueryEnvelope{Type: QueryTypeBuilder, Spec: QueryBuilderQuery[TraceAggregation]{Name: "A"}},
				want:     "A",
			},
			{
				name:     "log builder query",
				envelope: QueryEnvelope{Type: QueryTypeBuilder, Spec: QueryBuilderQuery[LogAggregation]{Name: "B"}},
				want:     "B",
			},
			{
				name:     "metric builder query",
				envelope: QueryEnvelope{Type: QueryTypeBuilder, Spec: QueryBuilderQuery[MetricAggregation]{Name: "C"}},
				want:     "C",
			},
			{
				name:     "formula",
				envelope: QueryEnvelope{Type: QueryTypeFormula, Spec: QueryBuilderFormula{Name: "F1"}},
				want:     "F1",
			},
			{
				name:     "promql",
				envelope: QueryEnvelope{Type: QueryTypePromQL, Spec: PromQuery{Name: "P1"}},
				want:     "P1",
			},
			{
				name:     "clickhouse",
				envelope: QueryEnvelope{Type: QueryTypeClickHouseSQL, Spec: ClickHouseQuery{Name: "CH1"}},
				want:     "CH1",
			},
			{
				name:     "trace operator",
				envelope: QueryEnvelope{Type: QueryTypeTraceOperator, Spec: QueryBuilderTraceOperator{Name: "TO1"}},
				want:     "TO1",
			},
			{
				name:     "join",
				envelope: QueryEnvelope{Type: QueryTypeJoin, Spec: QueryBuilderJoin{Name: "J1"}},
				want:     "J1",
			},
			{
				name:     "empty name",
				envelope: QueryEnvelope{Type: QueryTypeBuilder, Spec: QueryBuilderQuery[LogAggregation]{}},
				want:     "",
			},
		}
		for _, tt := range tests {
			t.Run(tt.name, func(t *testing.T) {
				got := tt.envelope.GetQueryName()
				if got != tt.want {
					t.Errorf("queryName() = %q, want %q", got, tt.want)
				}
			})
		}
	})

	t.Run("isDisabled", func(t *testing.T) {
		tests := []struct {
			name     string
			envelope QueryEnvelope
			want     bool
		}{
			{
				name:     "enabled builder query",
				envelope: QueryEnvelope{Type: QueryTypeBuilder, Spec: QueryBuilderQuery[LogAggregation]{Disabled: false}},
				want:     false,
			},
			{
				name:     "disabled builder query",
				envelope: QueryEnvelope{Type: QueryTypeBuilder, Spec: QueryBuilderQuery[LogAggregation]{Disabled: true}},
				want:     true,
			},
			{
				name:     "disabled formula",
				envelope: QueryEnvelope{Type: QueryTypeFormula, Spec: QueryBuilderFormula{Disabled: true}},
				want:     true,
			},
			{
				name:     "enabled promql",
				envelope: QueryEnvelope{Type: QueryTypePromQL, Spec: PromQuery{Disabled: false}},
				want:     false,
			},
			{
				name:     "disabled clickhouse",
				envelope: QueryEnvelope{Type: QueryTypeClickHouseSQL, Spec: ClickHouseQuery{Disabled: true}},
				want:     true,
			},
			{
				name:     "disabled trace operator",
				envelope: QueryEnvelope{Type: QueryTypeTraceOperator, Spec: QueryBuilderTraceOperator{Disabled: true}},
				want:     true,
			},
			{
				name:     "disabled join",
				envelope: QueryEnvelope{Type: QueryTypeJoin, Spec: QueryBuilderJoin{Disabled: true}},
				want:     true,
			},
		}
		for _, tt := range tests {
			t.Run(tt.name, func(t *testing.T) {
				got := tt.envelope.IsDisabled()
				if got != tt.want {
					t.Errorf("isDisabled() = %v, want %v", got, tt.want)
				}
			})
		}
	})
}

func TestGetQueryIdentifier(t *testing.T) {
	tests := []struct {
		name     string
		envelope QueryEnvelope
		index    int
		want     string
	}{
		{
			name:     "builder query with name",
			envelope: QueryEnvelope{Type: QueryTypeBuilder, Spec: QueryBuilderQuery[LogAggregation]{Name: "A"}},
			index:    0,
			want:     "query 'A'",
		},
		{
			name:     "builder query without name",
			envelope: QueryEnvelope{Type: QueryTypeBuilder, Spec: QueryBuilderQuery[LogAggregation]{}},
			index:    2,
			want:     "query at position 3",
		},
		{
			name:     "formula with name",
			envelope: QueryEnvelope{Type: QueryTypeFormula, Spec: QueryBuilderFormula{Name: "F1"}},
			index:    0,
			want:     "formula 'F1'",
		},
		{
			name:     "formula without name",
			envelope: QueryEnvelope{Type: QueryTypeFormula, Spec: QueryBuilderFormula{}},
			index:    1,
			want:     "formula at position 2",
		},
		{
			name:     "promql with name",
			envelope: QueryEnvelope{Type: QueryTypePromQL, Spec: PromQuery{Name: "P1"}},
			index:    0,
			want:     "PromQL query 'P1'",
		},
		{
			name:     "clickhouse with name",
			envelope: QueryEnvelope{Type: QueryTypeClickHouseSQL, Spec: ClickHouseQuery{Name: "CH1"}},
			index:    0,
			want:     "ClickHouse query 'CH1'",
		},
		{
			name:     "trace operator with name",
			envelope: QueryEnvelope{Type: QueryTypeTraceOperator, Spec: QueryBuilderTraceOperator{Name: "TO1"}},
			index:    0,
			want:     "trace operator 'TO1'",
		},
		{
			name:     "join without name",
			envelope: QueryEnvelope{Type: QueryTypeJoin, Spec: QueryBuilderJoin{}},
			index:    0,
			want:     "join at position 1",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got := getQueryIdentifier(tt.envelope, tt.index)
			if got != tt.want {
				t.Errorf("getQueryIdentifier() = %q, want %q", got, tt.want)
			}
		})
	}
}

func TestQueryRangeRequest_ValidateOrderByForAggregation(t *testing.T) {
	tests := []struct {
		name    string
		query   QueryBuilderQuery[TraceAggregation]
		wantErr bool
		errMsg  string
	}{
		{
			name: "order by with context-prefixed alias should pass",
			query: QueryBuilderQuery[TraceAggregation]{
				Name:   "A",
				Signal: telemetrytypes.SignalTraces,
				Aggregations: []TraceAggregation{
					{
						Expression: "count()",
						Alias:      "span.count_",
					},
				},
				Order: []OrderBy{
					{
						Direction: OrderDirectionDesc,
						Key: OrderByKey{
							TelemetryFieldKey: telemetrytypes.TelemetryFieldKey{
								Name:         "count_",
								FieldContext: telemetrytypes.FieldContextSpan,
							},
						},
					},
				},
			},
			wantErr: false,
		},
		{
			name: "order by with alias directly should pass",
			query: QueryBuilderQuery[TraceAggregation]{
				Name:   "A",
				Signal: telemetrytypes.SignalTraces,
				Aggregations: []TraceAggregation{
					{
						Expression: "count()",
						Alias:      "my_count",
					},
				},
				Order: []OrderBy{
					{
						Direction: OrderDirectionDesc,
						Key: OrderByKey{
							TelemetryFieldKey: telemetrytypes.TelemetryFieldKey{
								Name: "my_count",
							},
						},
					},
				},
			},
			wantErr: false,
		},
		{
			name: "order by with expression should pass",
			query: QueryBuilderQuery[TraceAggregation]{
				Name:   "A",
				Signal: telemetrytypes.SignalTraces,
				Aggregations: []TraceAggregation{
					{
						Expression: "count()",
					},
				},
				Order: []OrderBy{
					{
						Direction: OrderDirectionDesc,
						Key: OrderByKey{
							TelemetryFieldKey: telemetrytypes.TelemetryFieldKey{
								Name: "count()",
							},
						},
					},
				},
			},
			wantErr: false,
		},
		{
			name: "order by with invalid key should fail",
			query: QueryBuilderQuery[TraceAggregation]{
				Name:   "A",
				Signal: telemetrytypes.SignalTraces,
				Aggregations: []TraceAggregation{
					{
						Expression: "count()",
						Alias:      "my_count",
					},
				},
				Order: []OrderBy{
					{
						Direction: OrderDirectionDesc,
						Key: OrderByKey{
							TelemetryFieldKey: telemetrytypes.TelemetryFieldKey{
								Name: "invalid_key",
							},
						},
					},
				},
			},
			wantErr: true,
			errMsg:  "invalid order by key",
		},
		{
			name: "order by with group by key should pass",
			query: QueryBuilderQuery[TraceAggregation]{
				Name:   "A",
				Signal: telemetrytypes.SignalTraces,
				Aggregations: []TraceAggregation{
					{
						Expression: "count()",
					},
				},
				GroupBy: []GroupByKey{
					{
						TelemetryFieldKey: telemetrytypes.TelemetryFieldKey{
							Name: "service.name",
						},
					},
				},
				Order: []OrderBy{
					{
						Direction: OrderDirectionAsc,
						Key: OrderByKey{
							TelemetryFieldKey: telemetrytypes.TelemetryFieldKey{
								Name: "service.name",
							},
						},
					},
				},
			},
			wantErr: false,
		},
		{
			name: "order by with resource context-prefixed alias should pass",
			query: QueryBuilderQuery[TraceAggregation]{
				Name:   "A",
				Signal: telemetrytypes.SignalTraces,
				Aggregations: []TraceAggregation{
					{
						Expression: "count()",
						Alias:      "resource.count_",
					},
				},
				Order: []OrderBy{
					{
						Direction: OrderDirectionDesc,
						Key: OrderByKey{
							TelemetryFieldKey: telemetrytypes.TelemetryFieldKey{
								Name:         "count_",
								FieldContext: telemetrytypes.FieldContextResource,
							},
						},
					},
				},
			},
			wantErr: false,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			err := tt.query.Validate(GetValidationOptions(RequestTypeTimeSeries)...)
			if tt.wantErr {
				if err == nil {
					t.Errorf("validateOrderByForAggregation() expected error but got none")
					return
				}
				if tt.errMsg != "" && !contains(err.Error(), tt.errMsg) {
					t.Errorf("validateOrderByForAggregation() error = %v, want to contain %v", err.Error(), tt.errMsg)
				}
			} else {
				if err != nil {
					t.Errorf("validateOrderByForAggregation() unexpected error = %v", err)
				}
			}
		})
	}
}

func TestValidateOrderByResultColumns(t *testing.T) {
	order := func(key string) []OrderBy {
		return []OrderBy{{Direction: OrderDirectionDesc, Key: OrderByKey{TelemetryFieldKey: telemetrytypes.TelemetryFieldKey{Name: key}}}}
	}
	opts := GetValidationOptions(RequestTypeScalar)
	traces := func(key string, expressions ...string) error {
		q := QueryBuilderQuery[TraceAggregation]{Name: "A", Signal: telemetrytypes.SignalTraces, Order: order(key)}
		for _, expression := range expressions {
			q.Aggregations = append(q.Aggregations, TraceAggregation{Expression: expression})
		}
		return q.Validate(opts...)
	}
	logs := func(key string, expressions ...string) error {
		q := QueryBuilderQuery[LogAggregation]{Name: "A", Signal: telemetrytypes.SignalLogs, Order: order(key)}
		for _, expression := range expressions {
			q.Aggregations = append(q.Aggregations, LogAggregation{Expression: expression})
		}
		return q.Validate(opts...)
	}
	metrics := func(key string) error {
		q := QueryBuilderQuery[MetricAggregation]{
			Name:   "A",
			Signal: telemetrytypes.SignalMetrics,
			Aggregations: []MetricAggregation{{
				MetricName:       "test",
				TimeAggregation:  metrictypes.TimeAggregationAvg,
				SpaceAggregation: metrictypes.SpaceAggregationMax,
				ReduceTo:         ReduceToAvg,
			}},
			Order: order(key),
		}
		return q.Validate(opts...)
	}

	testCases := []struct {
		name    string
		err     error
		wantErr bool
	}{
		{"Traces_ResultColumn_Accepted", traces("__result_1", "count()", "avg(duration_nano)"), false},
		{"Traces_ResultColumnOutOfRange_Rejected", traces("__result_2", "count()", "avg(duration_nano)"), true},
		{"Traces_BareResult_OneAggregation_Accepted", traces("__result", "count()"), false},
		{"Traces_BareResult_TwoAggregations_Rejected", traces("__result", "count()", "avg(duration_nano)"), true},
		{"Logs_ResultColumn_Accepted", logs("__result_0", "count()"), false},
		{"Logs_BareResult_OneAggregation_Accepted", logs("__result", "count()"), false},
		{"Metrics_FirstResultColumn_Accepted", metrics("__result_0"), false},
		{"Metrics_SecondResultColumn_Rejected", metrics("__result_1"), true},
	}
	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			if testCase.wantErr {
				assert.ErrorContains(t, testCase.err, "invalid order by key")
			} else {
				assert.NoError(t, testCase.err)
			}
		})
	}
}

func TestRequestType_IsAggregation(t *testing.T) {
	tests := []struct {
		name        string
		requestType RequestType
		want        bool
	}{
		{"time_series is aggregation", RequestTypeTimeSeries, true},
		{"scalar is aggregation", RequestTypeScalar, true},
		{"distribution is aggregation", RequestTypeDistribution, true},
		{"raw is not aggregation", RequestTypeRaw, false},
		{"raw_stream is not aggregation", RequestTypeRawStream, false},
		{"trace is not aggregation", RequestTypeTrace, false},
		{"unknown is not aggregation", RequestTypeUnknown, false},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got := tt.requestType.IsAggregation()
			if got != tt.want {
				t.Errorf("IsAggregation() = %v, want %v", got, tt.want)
			}
		})
	}
}

func TestQueryRangeRequest_ValidateRequestType(t *testing.T) {
	validRequestTypes := []string{"valid request types are `scalar`, `time_series`, `raw`, `raw_stream`, `trace`, `heatmap`, `distribution`, `pattern`"}

	testCases := []struct {
		name        string
		requestType string
		message     string
	}{
		{
			name:        "Missing_Required",
			requestType: "",
			message:     "requestType is required",
		},
		{
			name:        "Timeseries_Unknown",
			requestType: `"requestType": "timeseries",`,
			message:     `unknown request type "timeseries"`,
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			body := fmt.Sprintf(`{"schemaVersion": "v1", "start": 1640995200000, "end": 1640998800000, %s "compositeQuery": {"queries": [{"type": "builder_query", "spec": {"name": "A", "signal": "logs"}}]}}`, testCase.requestType)

			var request QueryRangeRequest
			err := json.Unmarshal([]byte(body), &request)
			if err == nil {
				err = request.Validate()
			}
			require.Error(t, err)

			got := errors.AsJSON(err)
			assert.Equal(t, testCase.message, got.Message)
			assert.Equal(t, validRequestTypes, got.Suggestions)
		})
	}
}

func TestNonAggregationFieldsSkipped(t *testing.T) {
	// Fields that only apply to aggregation queries (groupBy, having, aggregations)
	// should be silently skipped for non-aggregation request types.
	t.Run("groupBy ignored for raw request type", func(t *testing.T) {
		query := QueryBuilderQuery[LogAggregation]{
			Name:   "A",
			Signal: telemetrytypes.SignalLogs,
			GroupBy: []GroupByKey{
				{TelemetryFieldKey: telemetrytypes.TelemetryFieldKey{Name: "service.name"}},
			},
		}
		err := query.Validate(GetValidationOptions(RequestTypeRaw)...)
		if err != nil {
			t.Errorf("expected no error for groupBy with raw request type, got: %v", err)
		}
	})

	t.Run("groupBy validated for timeseries request type", func(t *testing.T) {
		query := QueryBuilderQuery[LogAggregation]{
			Name:   "A",
			Signal: telemetrytypes.SignalLogs,
			Aggregations: []LogAggregation{
				{Expression: "count()"},
			},
			GroupBy: []GroupByKey{
				{TelemetryFieldKey: telemetrytypes.TelemetryFieldKey{Name: ""}},
			},
		}
		err := query.Validate(GetValidationOptions(RequestTypeTimeSeries)...)
		if err == nil {
			t.Errorf("expected error for empty groupBy key with timeseries request type")
		}
	})

	t.Run("having ignored for raw request type", func(t *testing.T) {
		query := QueryBuilderQuery[LogAggregation]{
			Name:   "A",
			Signal: telemetrytypes.SignalLogs,
			Having: &Having{Expression: "count() > 10"},
		}
		err := query.Validate(GetValidationOptions(RequestTypeRaw)...)
		if err != nil {
			t.Errorf("expected no error for having with raw request type, got: %v", err)
		}
	})

	t.Run("having ignored for trace request type", func(t *testing.T) {
		query := QueryBuilderQuery[TraceAggregation]{
			Name:   "A",
			Signal: telemetrytypes.SignalTraces,
			Having: &Having{Expression: "count() > 10"},
		}
		err := query.Validate(GetValidationOptions(RequestTypeTrace)...)
		if err != nil {
			t.Errorf("expected no error for having with trace request type, got: %v", err)
		}
	})

	t.Run("aggregations ignored for raw request type", func(t *testing.T) {
		query := QueryBuilderQuery[LogAggregation]{
			Name:   "A",
			Signal: telemetrytypes.SignalLogs,
			Aggregations: []LogAggregation{
				{Expression: "count()"},
			},
		}
		err := query.Validate(GetValidationOptions(RequestTypeRaw)...)
		if err != nil {
			t.Errorf("expected no error for aggregations with raw request type, got: %v", err)
		}
	})

	t.Run("aggregations ignored for raw_stream request type", func(t *testing.T) {
		query := QueryBuilderQuery[LogAggregation]{
			Name:   "A",
			Signal: telemetrytypes.SignalLogs,
			Aggregations: []LogAggregation{
				{Expression: "count()"},
			},
		}
		err := query.Validate(GetValidationOptions(RequestTypeRawStream)...)
		if err != nil {
			t.Errorf("expected no error for aggregations with raw_stream request type, got: %v", err)
		}
	})

	t.Run("selectFields validated for raw but not timeseries", func(t *testing.T) {
		query := QueryBuilderQuery[TraceAggregation]{
			Name:   "A",
			Signal: telemetrytypes.SignalTraces,
			Aggregations: []TraceAggregation{
				{Expression: "count()"},
			},
			SelectFields: []telemetrytypes.TelemetryFieldKey{
				{Name: "isRoot"},
			},
		}
		// Should error for raw (selectFields are validated)
		err := query.Validate(GetValidationOptions(RequestTypeRaw)...)
		if err == nil {
			t.Errorf("expected error for isRoot in selectFields with raw request type")
		}
		// Should pass for timeseries (selectFields skipped)
		err = query.Validate(GetValidationOptions(RequestTypeTimeSeries)...)
		if err != nil {
			t.Errorf("expected no error for isRoot in selectFields with timeseries request type, got: %v", err)
		}
	})
}

func TestMetricAggregationValidateForTypeAndTemporality(t *testing.T) {
	cases := []struct {
		name             string
		metricType       metrictypes.Type
		temporality      metrictypes.Temporality
		spaceAggregation metrictypes.SpaceAggregation
		comparisonParam  *metrictypes.ComparisonSpaceAggregationParam
		wantErr          bool
	}{
		{
			name:             "percentile on histogram is allowed",
			metricType:       metrictypes.HistogramType,
			spaceAggregation: metrictypes.SpaceAggregationPercentile95,
			wantErr:          false,
		},
		{
			name:             "percentile on delta exponential histogram is allowed",
			metricType:       metrictypes.ExpHistogramType,
			temporality:      metrictypes.Delta,
			spaceAggregation: metrictypes.SpaceAggregationPercentile99,
			wantErr:          false,
		},
		{
			name:             "cumulative exponential histogram is not allowed",
			metricType:       metrictypes.ExpHistogramType,
			temporality:      metrictypes.Cumulative,
			spaceAggregation: metrictypes.SpaceAggregationPercentile99,
			wantErr:          true,
		},
		{
			name:             "exponential histogram with unresolved temporality is not allowed",
			metricType:       metrictypes.ExpHistogramType,
			temporality:      metrictypes.Unknown,
			spaceAggregation: metrictypes.SpaceAggregationPercentile99,
			wantErr:          true,
		},
		{
			name:             "cumulative histogram is unaffected by the exponential histogram rule",
			metricType:       metrictypes.HistogramType,
			temporality:      metrictypes.Cumulative,
			spaceAggregation: metrictypes.SpaceAggregationPercentile95,
			wantErr:          false,
		},
		{
			name:             "percentile on summary is not allowed",
			metricType:       metrictypes.SummaryType,
			spaceAggregation: metrictypes.SpaceAggregationPercentile95,
			wantErr:          true,
		},
		{
			name:             "percentile on sum is not allowed",
			metricType:       metrictypes.SumType,
			spaceAggregation: metrictypes.SpaceAggregationPercentile95,
			wantErr:          true,
		},
		{
			name:             "non-percentile space aggregation on sum is allowed",
			metricType:       metrictypes.SumType,
			spaceAggregation: metrictypes.SpaceAggregationSum,
			wantErr:          false,
		},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			agg := MetricAggregation{
				MetricName:                      "test_metric",
				Type:                            tc.metricType,
				Temporality:                     tc.temporality,
				SpaceAggregation:                tc.spaceAggregation,
				ComparisonSpaceAggregationParam: tc.comparisonParam,
			}
			err := agg.ValidateForTypeAndTemporality()
			if tc.wantErr && err == nil {
				t.Errorf("expected error, got nil")
			}
			if !tc.wantErr && err != nil {
				t.Errorf("expected no error, got: %v", err)
			}
		})
	}
}

func TestValidateBucketCountingFormulaInputs(t *testing.T) {
	logsQuery := func(name string, expression string, disabled bool) QueryEnvelope {
		return QueryEnvelope{Type: QueryTypeBuilder, Spec: QueryBuilderQuery[LogAggregation]{
			Name:         name,
			Signal:       telemetrytypes.SignalLogs,
			Disabled:     disabled,
			Aggregations: []LogAggregation{{Expression: expression}},
		}}
	}
	metricsQuery := func(name string, metricName string) QueryEnvelope {
		return QueryEnvelope{Type: QueryTypeBuilder, Spec: QueryBuilderQuery[MetricAggregation]{
			Name:     name,
			Signal:   telemetrytypes.SignalMetrics,
			Disabled: true,
			Aggregations: []MetricAggregation{{
				MetricName:       metricName,
				Temporality:      metrictypes.Delta,
				TimeAggregation:  metrictypes.TimeAggregationRate,
				SpaceAggregation: metrictypes.SpaceAggregationSum,
			}},
		}}
	}

	testCases := []struct {
		name            string
		queries         []QueryEnvelope
		expression      string
		formulaDisabled bool
		expectedErr     string
	}{
		{
			name:       "MetricsInputs_Valid",
			queries:    []QueryEnvelope{metricsQuery("A", "http_requests_total"), metricsQuery("B", "http_errors_total")},
			expression: "B / A",
		},
		{
			name:            "DisabledFormulaOverDrawnLogsQuery_Valid",
			queries:         []QueryEnvelope{logsQuery("A", "attribute.quantity", false)},
			expression:      "A * 2",
			formulaDisabled: true,
		},
		{
			name:        "LogsBareField_Rejected",
			queries:     []QueryEnvelope{logsQuery("A", "attribute.quantity", true), logsQuery("B", "attribute.code.lineno", true)},
			expression:  "A + B",
			expectedErr: `formula "F1" reads logs or traces query "A", but logs and traces heatmaps do not support formulas`,
		},
		{
			name:        "LogsAggregation_Rejected",
			queries:     []QueryEnvelope{logsQuery("A", "avg(attribute.quantity)", true)},
			expression:  "A * 2",
			expectedErr: `formula "F1" reads logs or traces query "A"`,
		},
		{
			name:        "LowercaseReferenceToLogs_Rejected",
			queries:     []QueryEnvelope{metricsQuery("A", "http_requests_total"), logsQuery("B", "count()", true)},
			expression:  "A / b",
			expectedErr: `formula "F1" reads logs or traces query "B"`,
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			req := &QueryRangeRequest{
				RequestType: RequestTypeDistribution,
				CompositeQuery: CompositeQuery{Queries: append(testCase.queries,
					QueryEnvelope{Type: QueryTypeFormula, Spec: QueryBuilderFormula{Name: "F1", Expression: testCase.expression, Disabled: testCase.formulaDisabled}},
				)},
			}

			err := req.validateBucketCounting()
			if testCase.expectedErr == "" {
				assert.NoError(t, err)
				return
			}
			require.Error(t, err)
			assert.Contains(t, err.Error(), testCase.expectedErr)
		})
	}
}

func TestAggregateOver(t *testing.T) {
	testCases := []struct {
		name          string
		queryType     QueryType
		kind          RequestType
		aggregateOver AggregateOver
		valid         bool
	}{
		{"Scalar_Traces", QueryTypeBuilderAI, RequestTypeScalar, AggregateOverTraces, true},
		{"TimeSeries_Spans", QueryTypeBuilderAI, RequestTypeTimeSeries, AggregateOverSpans, true},
		{"Scalar_Omitted", QueryTypeBuilderAI, RequestTypeScalar, "", true},
		{"Raw_Omitted", QueryTypeBuilderAI, RequestTypeRaw, "", true},
		{"Raw", QueryTypeBuilderAI, RequestTypeRaw, AggregateOverSpans, false},
		{"RawStream", QueryTypeBuilderAI, RequestTypeRawStream, AggregateOverTraces, false},
		{"Trace", QueryTypeBuilderAI, RequestTypeTrace, AggregateOverTraces, false},
		{"Heatmap", QueryTypeBuilderAI, RequestTypeHeatmap, AggregateOverSpans, false},
		{"Distribution", QueryTypeBuilderAI, RequestTypeDistribution, AggregateOverTraces, false},
		{"RegularTraces", QueryTypeBuilder, RequestTypeScalar, AggregateOverSpans, false},
		{"SubQuery", QueryTypeSubQuery, RequestTypeTimeSeries, AggregateOverTraces, false},
		{"Unknown", QueryTypeBuilderAI, RequestTypeTimeSeries, "users", false},
	}
	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			query := QueryEnvelope{Type: testCase.queryType, Spec: QueryBuilderQuery[TraceAggregation]{
				Name: "A", Signal: telemetrytypes.SignalTraces, AggregateOver: testCase.aggregateOver, Aggregations: []TraceAggregation{{Expression: "count()"}},
			}}
			opts := GetValidationOptions(testCase.kind)
			err := query.Validate(opts...)
			if !testCase.valid {
				require.ErrorContains(t, err, "aggregateOver")
				return
			}
			require.NoError(t, err)

			data, err := json.Marshal(query)
			require.NoError(t, err)
			if testCase.aggregateOver == "" {
				assert.NotContains(t, string(data), `"aggregateOver"`)
			}
			var decoded QueryEnvelope
			require.NoError(t, json.Unmarshal(data, &decoded))
			require.NoError(t, decoded.Validate(opts...))
			spec, ok := decoded.Spec.(QueryBuilderQuery[TraceAggregation])
			require.True(t, ok)
			assert.Equal(t, testCase.aggregateOver, spec.Copy().AggregateOver)
		})
	}
}

func TestInvalidAggregateOverJSON(t *testing.T) {
	testCases := []struct {
		name  string
		value string
	}{
		{name: "Null", value: `null`},
		{name: "EmptyString", value: `""`},
		{name: "Singular", value: `"trace"`},
		{name: "UpperCase", value: `"SPANS"`},
		{name: "Number", value: `1`},
	}
	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			var envelope QueryEnvelope
			err := json.Unmarshal([]byte(fmt.Sprintf(`{"type":"builder_ai_query","spec":{"name":"A","aggregateOver":%s}}`, testCase.value)), &envelope)
			assert.ErrorContains(t, err, "aggregateOver")
		})
	}
}
