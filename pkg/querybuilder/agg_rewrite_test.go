package querybuilder

import (
	"testing"

	chparser "github.com/AfterShip/clickhouse-sql-parser/parser"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	qbtypes "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
)

func TestRewriteAggregationFunction(t *testing.T) {
	testCases := []struct {
		name     string
		expr     string
		wantName string
		wantArgs int
		wantErr  string
	}{
		{name: "Count_Star", expr: "COUNT(*)", wantName: "count"},
		{name: "Count_Empty", expr: "count()", wantName: "count"},
		{name: "Count_TooManyArguments", expr: "count(duration, name)", wantErr: `invalid number of arguments for "count": 2`},
		{name: "RateIf_UsesCountIf", expr: "rateIf(name EXISTS)", wantName: "countIf", wantArgs: 1},
		{name: "PercentileIf_Alias", expr: "p90_if(duration, name EXISTS)", wantName: "quantileIf(0.90)", wantArgs: 2},
		{name: "SumIf_MissingPredicate", expr: "sumIf(duration)", wantErr: `invalid number of arguments for "sumif": 1`},
		{name: "CountIf_NoArguments", expr: "countIf()", wantErr: `invalid number of arguments for "countif": 0`},
		{name: "ParametricSecondArgList_Rejected", expr: "sum(duration)(name)", wantErr: `invalid arguments for "sum"`},
		{name: "UnknownFunction", expr: "unknown(duration)", wantErr: "unrecognized function: unknown"},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			item, arguments, err := parseAggregation(testCase.expr)
			require.NoError(t, err)
			fn, ok := item.Expr.(*chparser.FunctionExpr)
			require.True(t, ok)

			_, args, err := rewriteAggregationFunction(fn, arguments)
			if testCase.wantErr != "" {
				require.ErrorContains(t, err, testCase.wantErr)
				return
			}
			require.NoError(t, err)
			assert.Equal(t, testCase.wantName, fn.Name.Name)
			assert.Len(t, args, testCase.wantArgs)
		})
	}
}

func TestRewriteTraceAggregation(t *testing.T) {
	cols := map[string]struct{}{
		"input_tokens": {}, "output_tokens": {}, "total_tokens": {}, "llm_call_count": {}, "max_llm_latency_ns": {},
	}

	testCases := []struct {
		name    string
		expr    string
		isTrace bool
		want    string
		used    []string
		isRate  bool
		wantErr string
	}{
		{name: "Avg_TraceCol", expr: "avg(trace.output_tokens)", isTrace: true, want: "avg(output_tokens)", used: []string{"output_tokens"}},
		{name: "Avg_UppercaseAndWhitespace", expr: "AVG ( trace.output_tokens )", isTrace: true, want: "avg(output_tokens)", used: []string{"output_tokens"}},
		{name: "Sum_TraceCol", expr: "sum(trace.total_tokens)", isTrace: true, want: "sum(total_tokens)", used: []string{"total_tokens"}},
		{name: "Count_TraceID", expr: "count(trace.trace_id)", isTrace: true, want: "count()"},
		{name: "Count_TooManyArguments_Rejected", expr: "count(trace.output_tokens, trace.input_tokens)", wantErr: `invalid number of arguments for "count": 2`},
		{name: "CountDistinct_TraceID", expr: "count(DISTINCT trace.trace_id)", isTrace: true, want: "count()"},
		{name: "CountDistinct_TraceCol", expr: "count(DISTINCT trace.output_tokens)", isTrace: true, want: "count(DISTINCT output_tokens)", used: []string{"output_tokens"}},
		{name: "Percentile_TraceCol", expr: "p90(trace.max_llm_latency_ns)", isTrace: true, want: "quantile(0.90)(max_llm_latency_ns)", used: []string{"max_llm_latency_ns"}},
		{name: "Sum_ExtraTraceArgument_Rejected", expr: "sum(trace.output_tokens, trace.input_tokens)", wantErr: `invalid number of arguments for "sum": 2`},
		{name: "Percentile_ExtraArgument_Rejected", expr: "p90(trace.output_tokens, 1)", wantErr: `invalid number of arguments for "p90": 2`},
		{name: "ParametricSecondArgList_Rejected", expr: "sum(trace.output_tokens)(trace.input_tokens + 1)", wantErr: `invalid arguments for "sum"`},
		{name: "Avg_ArithmeticBetweenTraceCols_Rejected", expr: "avg(trace.output_tokens + trace.input_tokens)", wantErr: "is not a field name"},
		{name: "Sum_ArithmeticWithConstant_Rejected", expr: "sum(trace.output_tokens * 1.5)", wantErr: "is not a field name"},
		{name: "Sum_MixedDomainsInArgument_Rejected", expr: "sum(trace.output_tokens + gen_ai.usage.input_tokens)", wantErr: "is not a field name"},
		{name: "Sum_LiteralArgument_Rejected", expr: "sum(1)", wantErr: "is not a field name"},
		{name: "Sum_NestedAggregate_Rejected", expr: "sum(count(trace.trace_id))", wantErr: "is not a field name"},
		{name: "Avg_BackquotedTraceCol_Rejected", expr: "avg(`trace.output_tokens`)", wantErr: "is not a field name"},
		{name: "Alias_Rejected", expr: "sum(trace.output_tokens) AS total", wantErr: "invalid aggregation expression"},
		{name: "MultipleSelectItems_Rejected", expr: "sum(trace.output_tokens), sum(trace.input_tokens)", wantErr: "invalid aggregation expression"},
		{name: "TrailingFromClause_Rejected", expr: "sum(trace.output_tokens) FROM system.tables", wantErr: "invalid aggregation expression"},
		{name: "MultipleStatements_Rejected", expr: "sum(trace.output_tokens); SELECT 1", wantErr: "invalid aggregation expression"},
		{name: "Ratio_TwoAggregations", expr: "sum(trace.output_tokens)/count(trace.trace_id)", isTrace: true, want: "sum(output_tokens) / count()", used: []string{"output_tokens"}},
		{name: "Count_Empty_SpanLevel", expr: "count()", isTrace: false},
		{name: "Count_Star_SpanLevel", expr: "count(*)", isTrace: false},
		{name: "Rate_Empty_SpanLevel", expr: "rate()", isTrace: false},
		{name: "Rate_Star_SpanLevel", expr: "rate(*)", isTrace: false},
		{name: "BareSpanColumn_SpanLevel", expr: "duration_nano", isTrace: false},
		{name: "Count_Empty_WithTraceAggregation_Rejected", expr: "sum(trace.output_tokens)/count()", wantErr: "mixes trace-level"},
		{name: "Count_Star_WithTraceAggregation_Rejected", expr: "sum(trace.output_tokens)/count(*)", wantErr: "mixes trace-level"},
		{name: "Rate_Empty_WithTraceAggregation_Rejected", expr: "sum(trace.output_tokens) + rate()", wantErr: "mixes trace-level"},
		{name: "Rate_Star_WithTraceAggregation_Rejected", expr: "sum(trace.output_tokens) + rate(*)", wantErr: "mixes trace-level"},
		{name: "SpanAttribute_SpanLevel", expr: "sum(gen_ai.usage.output_tokens)", isTrace: false},
		{name: "HyphenatedKey_SpanLevel", expr: "sum(http.response.body-size)", isTrace: false},
		{name: "SlashKey_SpanLevel", expr: "count_distinct(k8s.pod.labels.app.kubernetes.io/name)", isTrace: false},
		{name: "CountIf_SpanPredicate_SpanLevel", expr: "countIf(has_error = true)", isTrace: false},
		{name: "CountIf_QuotedCommaAndParen_SpanLevel", expr: "countIf(name = 'a, b (c)')", isTrace: false},
		{name: "CountIf_Exists_SpanLevel", expr: "countIf(gen_ai.request.model EXISTS)", isTrace: false},
		{name: "CountIf_NotContains_SpanLevel", expr: "countIf(name NOT CONTAINS 'chat')", isTrace: false},
		{name: "Percentile_TypedAttribute_SpanLevel", expr: "p95(gen_ai.usage.output_tokens:number)", isTrace: false},
		{name: "MixedDomains_TwoAggregations_Rejected", expr: "sum(trace.output_tokens) + sum(gen_ai.usage.input_tokens)", wantErr: "mixes trace-level"},
		{name: "OutputOnlyColumn_Rejected", expr: "avg(trace.span_count)", wantErr: "unknown trace-level aggregation column"},
		{name: "UnknownColumn_Rejected", expr: "avg(trace.bogus)", wantErr: "unknown trace-level aggregation column"},
		{name: "MultiSegmentColumn_RejectedByFullName", expr: "avg(trace.service.name)", wantErr: `"trace.service.name"`},
		{name: "BareTraceIdentifier_SpanLevel", expr: "avg(trace)", isTrace: false},
		{name: "UnknownFunction_TraceCol_Rejected", expr: "unknown(trace.output_tokens)", wantErr: "unrecognized function: unknown"},
		{name: "NonAggregateWrapper_Rejected", expr: "round(avg(trace.output_tokens), 2)", wantErr: "unrecognized function: round"},
		{name: "CountIf_TraceColComparison_Rejected", expr: "countIf(trace.output_tokens > 1000)", wantErr: "not supported"},
		{name: "CountIf_Uppercase_TraceCol_Rejected", expr: "COUNTIF(trace.output_tokens > 1)", wantErr: "not supported"},
		{name: "CountIf_TraceKeyExists_Rejected", expr: "countIf(trace.output_tokens EXISTS)", wantErr: "not supported"},
		{name: "SumIf_TraceValueWithSpanPredicate_Rejected", expr: "sumIf(trace.output_tokens, name CONTAINS trace.foo)", wantErr: "not supported"},
		{name: "SumIf_UnknownTraceCol_CombinatorErrorWins", expr: "sumIf(trace.bogus, has_error = true)", wantErr: "not supported"},
		{name: "SumIf_TypedTraceValue_Rejected", expr: "sumIf(trace.output_tokens:number, name = trace.foo)", wantErr: "not supported"},
		{name: "SumIf_MissingPredicate_Rejected", expr: "sumIf(trace.output_tokens)", wantErr: `invalid number of arguments for "sumif": 1`},
		{name: "CountIf_ExtraArgument_Rejected", expr: "countIf(gen_ai.request.model EXISTS, extra)", wantErr: `invalid number of arguments for "countif": 2`},
		{name: "Sum_TypedTraceValue_Rejected", expr: "sum(trace.output_tokens:number)", wantErr: "type suffixes"},
		{name: "CountIf_TraceKeyAndBareValue_Rejected", expr: "countIf(name = trace.foo OR trace.output_tokens > 0)", wantErr: "not supported"},
		{name: "FilterPredicate_WithTraceAggregation_Rejected", expr: "countIf(gen_ai.request.model EXISTS) / count(trace.trace_id)", wantErr: "mixes trace-level"},
		{name: "CountIf_MalformedPredicate_Rejected", expr: "countIf(name = )", wantErr: "syntax errors"},
		{name: "CountIf_MissingPredicate_Rejected", expr: "countIf()", wantErr: `invalid number of arguments for "countif": 0`},
		{name: "CountIf_UnbalancedCall_Rejected", expr: "countIf(gen_ai.request.model EXISTS", wantErr: "expected ')'"},
		{name: "BareTraceCol_Rejected", expr: "trace.output_tokens", wantErr: "must be inside an aggregation function"},
		{name: "BackquotedBareTraceCol_Rejected", expr: "`trace.output_tokens`", wantErr: "must be inside an aggregation function"},
		{name: "BareTraceID_Rejected", expr: "trace.trace_id", wantErr: "must be inside an aggregation function"},
		{name: "ArithmeticOutsideAggregation_Rejected", expr: "trace.output_tokens + trace.input_tokens", wantErr: "must be inside an aggregation function"},
		{name: "TraceColBesideAggregation_Rejected", expr: "sum(trace.output_tokens) + trace.input_tokens", wantErr: "must be inside an aggregation function"},
		{name: "Aggregation_ScaledByConstant", expr: "sum(trace.output_tokens) * 2", isTrace: true, want: "sum(output_tokens) * 2", used: []string{"output_tokens"}},
		{name: "Rate_TraceID", expr: "rate(trace.trace_id)", isTrace: true, want: "count()", isRate: true},
		{name: "RateSum_TraceCol", expr: "rate_sum(trace.output_tokens)", isTrace: true, want: "sum(output_tokens)", used: []string{"output_tokens"}, isRate: true},
		{name: "Rate_MixedWithAnotherAggregation_Rejected", expr: "rate(trace.trace_id) + avg(trace.output_tokens)", wantErr: "combines a rate with another aggregation"},
		{name: "Rate_RatioOfTwoRates_Rejected", expr: "rate_sum(trace.output_tokens)/rate_sum(trace.input_tokens)", wantErr: "combines a rate with another aggregation"},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			ta, isTrace, err := RewriteTraceAggregation(testCase.expr, cols, "")
			if testCase.wantErr != "" {
				require.ErrorContains(t, err, testCase.wantErr)
				return
			}
			require.NoError(t, err)
			require.Equal(t, testCase.isTrace, isTrace)
			if !testCase.isTrace {
				assert.Empty(t, ta.expr)
				assert.Nil(t, ta.Used)
				return
			}
			assert.Equal(t, testCase.want, ta.expr)
			assert.Equal(t, testCase.isRate, ta.isRate)
			for _, u := range testCase.used {
				assert.Contains(t, ta.Used, u)
			}
			assert.Len(t, ta.Used, len(testCase.used))
		})
	}
}

func TestRewriteTraceAggregation_AggregateOver(t *testing.T) {
	testCases := []struct {
		name          string
		expr          string
		aggregateOver qbtypes.AggregateOver
		want          string
		wantErr       string
	}{
		{name: "Count", expr: "count()", aggregateOver: qbtypes.AggregateOverTraces, want: "count()"},
		{name: "CountStar", expr: "count(*)", aggregateOver: qbtypes.AggregateOverTraces, want: "count()"},
		{name: "Rate", expr: "rate()", aggregateOver: qbtypes.AggregateOverTraces, want: "count()/60"},
		{name: "RateStar", expr: "rate(*)", aggregateOver: qbtypes.AggregateOverTraces, want: "count()/60"},
		{name: "RateTraceID", expr: "rate(trace.trace_id)", aggregateOver: qbtypes.AggregateOverTraces, want: "count()/60"},
		{name: "Ratio", expr: "sum(trace.total_tokens) / count()", aggregateOver: qbtypes.AggregateOverTraces, want: "sum(total_tokens) / count()"},
		{name: "DistinctID", expr: "count_distinct(trace_id)", aggregateOver: qbtypes.AggregateOverTraces, want: "count()"},
		{name: "DistinctSpanIDKey", expr: "countDistinct(span.trace_id)", aggregateOver: qbtypes.AggregateOverTraces, want: "count()"},
		{name: "DistinctDeprecatedID", expr: "count(DISTINCT traceID)", aggregateOver: qbtypes.AggregateOverTraces, want: "count()"},
		{name: "DistinctTraceID", expr: "count_distinct(trace.trace_id)", aggregateOver: qbtypes.AggregateOverTraces, want: "count()"},
		{name: "DistinctMultiKey", expr: "count_distinct(trace_id,span_id)", aggregateOver: qbtypes.AggregateOverTraces},
		{name: "AttributeID", expr: "count_distinct(attribute.trace_id)", aggregateOver: qbtypes.AggregateOverTraces},
		{name: "ResourceID", expr: "count_distinct(resource.trace_id)", aggregateOver: qbtypes.AggregateOverTraces},
		{name: "NonDistinctID", expr: "count(trace_id)", aggregateOver: qbtypes.AggregateOverTraces},
		{name: "NonDistinctRate", expr: "rate(trace_id)", aggregateOver: qbtypes.AggregateOverTraces},
		{name: "CountIf", expr: "countIf(name = 'chat')", aggregateOver: qbtypes.AggregateOverTraces},
		{name: "DistinctID_OverSpans", expr: "count_distinct(trace_id)", aggregateOver: qbtypes.AggregateOverSpans},
		{name: "DistinctID_Omitted", expr: "count_distinct(trace_id)"},
		{name: "ConditionalDistinctID", expr: "countDistinctIf(trace_id, name = 'chat')", aggregateOver: qbtypes.AggregateOverTraces},
		{name: "ConditionalTraceID", expr: "countDistinctIf(trace.trace_id, name = 'chat')", aggregateOver: qbtypes.AggregateOverTraces, wantErr: "not supported"},
		{name: "MultiKeyTraceCount", expr: "count_distinct(trace.trace_id, trace.total_tokens)", aggregateOver: qbtypes.AggregateOverTraces, want: "countDistinct(trace_id, total_tokens)"},
		{name: "NullableTraceColumn", expr: "count(trace.total_tokens)", aggregateOver: qbtypes.AggregateOverTraces, want: "count(total_tokens)"},
		{name: "TypedTraceID", expr: "count(trace.trace_id:string)", aggregateOver: qbtypes.AggregateOverTraces, wantErr: "type suffixes"},
		{name: "Ratio_Omitted", expr: "sum(trace.total_tokens) / count_distinct(trace_id)", wantErr: "mixes trace-level"},
		{name: "Rate_Mixed", expr: "rate() + sum(trace.total_tokens)", aggregateOver: qbtypes.AggregateOverTraces, wantErr: "combines a rate"},
	}
	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			agg, isTrace, err := RewriteTraceAggregation(testCase.expr, map[string]struct{}{"total_tokens": {}}, testCase.aggregateOver)
			if testCase.wantErr != "" {
				require.ErrorContains(t, err, testCase.wantErr)
				return
			}
			require.NoError(t, err)
			assert.Equal(t, testCase.want != "", isTrace)
			assert.Equal(t, testCase.want, agg.Rendered(60))
		})
	}
}
