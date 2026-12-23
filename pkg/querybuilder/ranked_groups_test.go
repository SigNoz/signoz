package querybuilder

import (
	"testing"

	"github.com/huandu/go-sqlbuilder"
	"github.com/stretchr/testify/assert"

	qbtypes "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
)

func TestJoinRankedGroups(t *testing.T) {
	orderBy := func(name string, direction qbtypes.OrderDirection, aggregation int) qbtypes.ResolvedOrderBy {
		return qbtypes.ResolvedOrderBy{
			OrderBy:          qbtypes.OrderBy{Key: qbtypes.OrderByKey{TelemetryFieldKey: telemetrytypes.TelemetryFieldKey{Name: name}}, Direction: direction},
			AggregationIndex: aggregation,
			IsAggregation:    aggregation >= 0,
		}
	}
	groups := []qbtypes.GroupByKey{
		{TelemetryFieldKey: telemetrytypes.TelemetryFieldKey{Name: "service.name"}},
		{TelemetryFieldKey: telemetrytypes.TelemetryFieldKey{Name: "region"}},
	}

	testCases := []struct {
		name       string
		order      []qbtypes.ResolvedOrderBy
		groupExprs []string
		want       string
	}{
		{
			name:       "NoOrder_RanksByFirstResult",
			groupExprs: []string{"`k0`", "`k1`"},
			want:       "SELECT ts FROM logs GLOBAL INNER JOIN (SELECT `k0` AS __key_0, `k1` AS __key_1, row_number() OVER (ORDER BY __result_0 DESC) AS __rank FROM __limit_cte) AS __page ON `k0` = __page.__key_0 AND `k1` = __page.__key_1",
		},
		{
			name:       "AggregationThenGroupKey_FollowsLimitOrder",
			order:      []qbtypes.ResolvedOrderBy{orderBy("__result_1", qbtypes.OrderDirectionAsc, 1), orderBy("region", qbtypes.OrderDirectionDesc, -1)},
			groupExprs: []string{"`k0`", "`k1`"},
			want:       "SELECT ts FROM logs GLOBAL INNER JOIN (SELECT `k0` AS __key_0, `k1` AS __key_1, row_number() OVER (ORDER BY __result_1 asc, `k1` desc) AS __rank FROM __limit_cte) AS __page ON `k0` = __page.__key_0 AND `k1` = __page.__key_1",
		},
		{
			name:       "GroupExpressions_JoinOnExpression",
			groupExprs: []string{"toString(service)", "toString(attrs['region'])"},
			want:       "SELECT ts FROM logs GLOBAL INNER JOIN (SELECT `k0` AS __key_0, `k1` AS __key_1, row_number() OVER (ORDER BY __result_0 DESC) AS __rank FROM __limit_cte) AS __page ON toString(service) = __page.__key_0 AND toString(attrs['region']) = __page.__key_1",
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			sb := sqlbuilder.NewSelectBuilder()
			sb.Select("ts").From("logs")

			JoinRankedGroups(sb, testCase.order, groups, testCase.groupExprs, []string{"`k0`", "`k1`"})

			query, _ := sb.BuildWithFlavor(sqlbuilder.ClickHouse)
			assert.Equal(t, testCase.want, query)
		})
	}
}
