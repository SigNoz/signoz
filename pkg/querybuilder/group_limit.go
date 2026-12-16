package querybuilder

import (
	"fmt"
	"strings"

	"github.com/SigNoz/signoz/pkg/clickhousesql"
	qbtypes "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
	"github.com/huandu/go-sqlbuilder"
)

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
			column = sqlbuilder.Escape(clickhousesql.Identifier(clause.Key.Name))
			for i, group := range groups {
				if group.Name == clause.Key.Name {
					column = aliases[i]
					used[i] = true
					break
				}
			}
		}
		columns = append(columns, column+" "+clause.Direction.StringValue())
	}
	// If there is no order by, use the first aggregation in descending order.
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

// JoinRankedGroups filters to the selected page and carries its whole-window
// ordering through the bucket aggregation. Reference __limit_cte only once:
// ClickHouse can execute a CTE again for every reference. Number just the
// limited rows, using the same order that selected them before LIMIT/OFFSET.
func JoinRankedGroups(sb *sqlbuilder.SelectBuilder, aliases, order []string) {
	columns := make([]string, 0, len(aliases)+1)
	on := make([]string, 0, len(aliases))
	for i, alias := range aliases {
		key := fmt.Sprintf("__key_%d", i)
		columns = append(columns, alias+" AS "+key)
		on = append(on, alias+" = __page."+key)
	}
	columns = append(columns, "row_number() OVER (ORDER BY "+strings.Join(order, ", ")+") AS __rank")
	sb.JoinWithOption("GLOBAL INNER", "(SELECT "+strings.Join(columns, ", ")+" FROM __limit_cte) AS __page", on...)
}
