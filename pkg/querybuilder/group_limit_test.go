package querybuilder

import (
	"strings"
	"testing"

	"github.com/huandu/go-sqlbuilder"
	"github.com/stretchr/testify/assert"

	qbtypes "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
)

func TestJoinRankedGroups_MixedOrder(t *testing.T) {
	group := func(name string) qbtypes.GroupByKey {
		return qbtypes.GroupByKey{TelemetryFieldKey: telemetrytypes.TelemetryFieldKey{Name: name}}
	}
	order := func(name string, direction qbtypes.OrderDirection) qbtypes.OrderBy {
		return qbtypes.OrderBy{Key: qbtypes.OrderByKey{TelemetryFieldKey: telemetrytypes.TelemetryFieldKey{Name: name}}, Direction: direction}
	}
	query := qbtypes.QueryBuilderQuery[qbtypes.LogAggregation]{
		Aggregations: []qbtypes.LogAggregation{{Expression: "count()"}, {Expression: "max(duration)"}},
		GroupBy:      []qbtypes.GroupByKey{group("service$$name"), group("severity_text")},
		Order:        []qbtypes.OrderBy{order("__result_1", qbtypes.OrderDirectionDesc), order("severity_text", qbtypes.OrderDirectionAsc)},
	}

	aliases := []string{GroupByColumnAlias(0, "service$$name"), GroupByColumnAlias(1, "severity_text")}
	// An explicit secondary sort precedes the remaining group key used to break ties.
	columns := AggregationOrder(query.ResolvedOrder(), query.GroupBy, aliases, true)
	assert.Equal(t, []string{"__result_1 desc", "`__GROUP_BY_KEY_1_severity_text` asc", sqlbuilder.Escape("`__GROUP_BY_KEY_0_service$$name`")}, columns)
	sb := sqlbuilder.NewSelectBuilder()
	sb.Select("ts").From("logs")
	ApplyTimeSeriesPage(sb, &query, aliases, columns, false)
	sql, _ := sb.BuildWithFlavor(sqlbuilder.ClickHouse)
	assert.Contains(t, sql, "ORDER BY min(__page.__rank), ts desc")
	assert.Equal(t, 1, strings.Count(sql, "FROM __limit_cte"))
	assert.Contains(t, sql, "row_number() OVER (ORDER BY __result_1 desc, `__GROUP_BY_KEY_1_severity_text` asc, `__GROUP_BY_KEY_0_service$$name`)")
	assert.Contains(t, sql, "ON `__GROUP_BY_KEY_0_service$$name` <=> __page.__key_0 AND `__GROUP_BY_KEY_1_severity_text` <=> __page.__key_1")
}

func TestApplyTimeSeriesPage_Heatmap(t *testing.T) {
	query := qbtypes.QueryBuilderQuery[qbtypes.LogAggregation]{
		GroupBy:      []qbtypes.GroupByKey{{TelemetryFieldKey: telemetrytypes.TelemetryFieldKey{Name: "service"}}},
		Aggregations: []qbtypes.LogAggregation{{Expression: "count()"}},
		Limit:        2,
	}
	aliases := []string{GroupByColumnAlias(0, "service")}
	order := AggregationOrder(query.ResolvedOrder(), query.GroupBy, aliases, false)
	assert.Equal(t, []string{"__result_0 DESC"}, order)

	sb := sqlbuilder.NewSelectBuilder()
	sb.Select("ts").From("logs")
	ApplyTimeSeriesPage(sb, &query, aliases, order, true)
	sql, _ := sb.BuildWithFlavor(sqlbuilder.ClickHouse)
	assert.Contains(t, sql, "WHERE (`__GROUP_BY_KEY_0_service`) GLOBAL IN (SELECT `__GROUP_BY_KEY_0_service` FROM __limit_cte)")
	assert.NotContains(t, sql, "__rank")
}
