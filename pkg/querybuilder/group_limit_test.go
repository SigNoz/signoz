package querybuilder

import (
	"strings"
	"testing"

	qbtypes "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/huandu/go-sqlbuilder"
	"github.com/stretchr/testify/assert"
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
		GroupBy:      []qbtypes.GroupByKey{group("service.name"), group("severity_text")},
		Order:        []qbtypes.OrderBy{order("__result_1", qbtypes.OrderDirectionDesc), order("severity_text", qbtypes.OrderDirectionAsc)},
	}

	aliases := GroupByKeys(query.GroupBy)
	// An explicit secondary sort precedes the remaining group key used to break ties.
	columns := AggregationOrder(query.ResolvedOrder(), query.GroupBy, aliases, true)
	assert.Equal(t, []string{"__result_1 desc", "`severity_text` asc", "`service.name`"}, columns)
	sb := sqlbuilder.NewSelectBuilder()
	sb.Select("ts").From("logs")
	JoinRankedGroups(sb, aliases, columns)
	sql, _ := sb.BuildWithFlavor(sqlbuilder.ClickHouse)
	assert.Equal(t, 1, strings.Count(sql, "FROM __limit_cte"))
	assert.Contains(t, sql, "row_number() OVER (ORDER BY __result_1 desc, `severity_text` asc, `service.name`)")
	assert.Contains(t, sql, "ON `service.name` = __page.__key_0 AND `severity_text` = __page.__key_1")
}
