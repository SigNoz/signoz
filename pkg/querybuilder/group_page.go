package querybuilder

import (
	"fmt"
	"strings"

	"github.com/huandu/go-sqlbuilder"

	"github.com/SigNoz/signoz/pkg/clickhousesql"
	qbtypes "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
)

// GroupPage is the page of groups __limit_cte selected, as fragments for the
// query that reads their buckets.
type GroupPage struct {
	// With declares __page_keys, the page's keys in page order. It follows
	// __limit_cte in the WITH clause.
	With string
	// Filter keeps the rows whose group is on the page.
	Filter string
	// Order sorts by a group's position on the page.
	Order string
}

// NewGroupPage ranks the page by order, or by the first aggregation when order
// is empty. groupExprs are the group keys as the bucket query computes them and
// limitKeys the same keys as __limit_cte's columns, both escaped for go-sqlbuilder.
func NewGroupPage(order []qbtypes.ResolvedOrderBy, groups []qbtypes.GroupByKey, groupExprs, limitKeys []string) GroupPage {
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

	key := groupTuple(limitKeys)
	// groupArray alone does not promise the subquery's order, so sort by rank.
	keys := sqlbuilder.NewSelectBuilder()
	keys.Select(fmt.Sprintf("arrayMap(x -> x.2, arraySort(x -> x.1, groupArray((__rank, %s))))", key))
	keys.From(fmt.Sprintf("(SELECT %s, row_number() OVER (ORDER BY %s) AS __rank FROM __limit_cte)", strings.Join(limitKeys, ", "), strings.Join(rankOrder, ", ")))
	keysSQL, _ := keys.BuildWithFlavor(sqlbuilder.ClickHouse)

	filter := fmt.Sprintf("%s GLOBAL IN (SELECT arrayJoin(__page_keys))", groupExprs[0])
	if len(groupExprs) > 1 {
		// As whole tuples, a group with a NULL key would match. untuple compares key by key.
		filter = fmt.Sprintf("%s GLOBAL IN (SELECT untuple(arrayJoin(__page_keys)))", groupTuple(groupExprs))
	}

	return GroupPage{
		With:   fmt.Sprintf("(%s) AS __page_keys", keysSQL),
		Filter: filter,
		Order:  fmt.Sprintf("transform(%s, __page_keys, arrayEnumerate(__page_keys), 0)", key),
	}
}

func groupTuple(keys []string) string {
	if len(keys) == 1 {
		return keys[0]
	}
	return "(" + strings.Join(keys, ", ") + ")"
}

func limitKey(name string, groups []qbtypes.GroupByKey, limitKeys []string) string {
	for i, group := range groups {
		if group.Name == name {
			return limitKeys[i]
		}
	}

	return sqlbuilder.Escape(clickhousesql.Identifier(name))
}
