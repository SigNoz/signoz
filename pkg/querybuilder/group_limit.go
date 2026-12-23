package querybuilder

import (
	"fmt"
	"strings"

	"github.com/huandu/go-sqlbuilder"

	"github.com/SigNoz/signoz/pkg/clickhousesql"
	qbtypes "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
)

// GroupByColumnAlias returns a quoted alias ready for sqlbuilder. The positional
// prefix prevents JOIN ON from resolving the alias to a table column.
func GroupByColumnAlias(i int, name string) string {
	return sqlbuilder.Escape(clickhousesql.Identifier(fmt.Sprintf("__GROUP_BY_KEY_%d_%s", i, name)))
}

func ApplyTimeSeriesPage[T any](sb *sqlbuilder.SelectBuilder, query *qbtypes.QueryBuilderQuery[T], aliases, limitOrder []string, heatmap bool) {
	if len(limitOrder) > 0 {
		if !heatmap {
			JoinRankedGroups(sb, aliases, limitOrder)
			sb.OrderBy("min(__page.__rank)", "ts desc")
			return
		}

		// Heatmaps page groups but their rows represent cells on a separate bucket axis.
		keys := strings.Join(aliases, ", ")
		sb.Where(fmt.Sprintf("(%s) GLOBAL IN (SELECT %s FROM __limit_cte)", keys, keys))
	}

	OrderTimeSeries(sb, query.ResolvedOrder(), query.GroupBy, aliases)
}

func OrderTimeSeries(sb *sqlbuilder.SelectBuilder, order []qbtypes.ResolvedOrderBy, groups []qbtypes.GroupByKey, aliases []string) {
	if len(order) == 0 {
		return
	}

	for _, clause := range order {
		if !clause.IsAggregation {
			column, _ := groupOrderColumn(clause.Key.Name, groups, aliases)
			sb.OrderBy(column + " " + clause.Direction.StringValue())
		}
	}
	sb.OrderBy("ts desc")
}

// AggregationOrder renders scalar order keys using the selected group aliases.
// Time-series pages need a total order, including when a tie spans two pages.
func AggregationOrder(order []qbtypes.ResolvedOrderBy, groups []qbtypes.GroupByKey, aliases []string, stable bool) []string {
	columns := make([]string, 0, len(order)+len(groups))
	used := make([]bool, len(groups))

	for _, clause := range order {
		var column string
		if clause.IsAggregation {
			column = fmt.Sprintf("__result_%d", clause.AggregationIndex)
		} else {
			var index int
			column, index = groupOrderColumn(clause.Key.Name, groups, aliases)
			if index >= 0 {
				used[index] = true
			}
		}
		columns = append(columns, column+" "+clause.Direction.StringValue())
	}

	if len(order) == 0 {
		columns = append(columns, "__result_0 DESC")
	}
	if stable {
		for i, alias := range aliases {
			if !used[i] {
				columns = append(columns, alias)
			}
		}
	}

	return columns
}

// Rank only the selected page, using the same total order as LIMIT/OFFSET.
// Referencing __limit_cte twice would repeat the whole-window scan.
func JoinRankedGroups(sb *sqlbuilder.SelectBuilder, aliases, order []string) {
	columns := make([]string, 0, len(aliases)+1)
	on := make([]string, 0, len(aliases))
	for i, alias := range aliases {
		key := fmt.Sprintf("__key_%d", i)
		columns = append(columns, alias+" AS "+key)
		on = append(on, alias+" <=> __page."+key)
	}

	columns = append(columns, "row_number() OVER (ORDER BY "+strings.Join(order, ", ")+") AS __rank")
	sb.JoinWithOption("GLOBAL INNER", "(SELECT "+strings.Join(columns, ", ")+" FROM __limit_cte) AS __page", on...)
}

func groupOrderColumn(name string, groups []qbtypes.GroupByKey, aliases []string) (string, int) {
	for i, group := range groups {
		if group.Name == name {
			return aliases[i], i
		}
	}

	return sqlbuilder.Escape(clickhousesql.Identifier(name)), -1
}
