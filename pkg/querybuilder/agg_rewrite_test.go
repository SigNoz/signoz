package querybuilder

import (
	"testing"

	chparser "github.com/AfterShip/clickhouse-sql-parser/parser"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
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
		{name: "PercentileIf_Alias", expr: "p90_if(duration, name EXISTS)", wantName: "quantileIf(0.90)", wantArgs: 2},
		{name: "SumIf_MissingPredicate", expr: "sumIf(duration)", wantErr: `invalid number of arguments for "sumif": 1`},
		{name: "CountIf_NoArguments", expr: "countIf()", wantErr: `invalid number of arguments for "countif": 0`},
		{name: "UnknownFunction", expr: "unknown(duration)", wantErr: "unrecognized function: unknown"},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			item, arguments, err := parseAggregation(testCase.expr, nil)
			require.NoError(t, err)
			fn, ok := item.Expr.(*chparser.FunctionExpr)
			require.True(t, ok)

			_, args, err := RewriteAggregationFunction(fn, arguments)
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

func TestRewriteAggregationFunction_ScopedCountStar(t *testing.T) {
	item, arguments, err := ParseScopedAggregation("count(*)")
	require.NoError(t, err)
	fn, ok := item.Expr.(*chparser.FunctionExpr)
	require.True(t, ok)

	_, _, err = RewriteAggregationFunction(fn, arguments)
	require.NoError(t, err)
	assert.Equal(t, "count()", chparser.Format(item))
}
