package querybuilder

import (
	"fmt"
	"strings"

	"github.com/huandu/go-sqlbuilder"

	"github.com/SigNoz/signoz/pkg/clickhousesql"
	qbtypes "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
)

// JoinRankedGroups keeps only the groups __limit_cte selected and exposes each
// one's position as __page.__rank, ordered the way __limit_cte ordered them.
// groupExprs are the group keys as the joining query computes them; limitKeys
// are the same keys as __limit_cte's columns.
func JoinRankedGroups(sb *sqlbuilder.SelectBuilder, order []qbtypes.ResolvedOrderBy, groups []qbtypes.GroupByKey, groupExprs, limitKeys []string) {
	rankOrder := make([]string, 0, len(order))
	for _, clause := range order {
		column := fmt.Sprintf("__result_%d", clause.AggregationIndex)
		if !clause.IsAggregation {
			column = limitKey(clause.Key.Name, groups, limitKeys)
		}
		rankOrder = append(rankOrder, column+" "+clause.Direction.StringValue())
	}
	if len(rankOrder) == 0 {
		rankOrder = append(rankOrder, "__result_0 DESC")
	}

	columns := make([]string, 0, len(limitKeys)+1)
	conditions := make([]string, 0, len(limitKeys))
	for i, key := range limitKeys {
		columns = append(columns, fmt.Sprintf("%s AS __key_%d", key, i))
		conditions = append(conditions, fmt.Sprintf("%s = __page.__key_%d", groupExprs[i], i))
	}
	columns = append(columns, fmt.Sprintf("row_number() OVER (ORDER BY %s) AS __rank", strings.Join(rankOrder, ", ")))

	sb.JoinWithOption("GLOBAL INNER", fmt.Sprintf("(SELECT %s FROM __limit_cte) AS __page", strings.Join(columns, ", ")), conditions...)
}

func limitKey(name string, groups []qbtypes.GroupByKey, limitKeys []string) string {
	for i, group := range groups {
		if group.Name == name {
			return limitKeys[i]
		}
	}

	return sqlbuilder.Escape(clickhousesql.Identifier(name))
}
