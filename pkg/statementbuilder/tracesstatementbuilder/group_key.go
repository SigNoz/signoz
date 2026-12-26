package tracesstatementbuilder

import (
	"fmt"
	"strings"

	"github.com/huandu/go-sqlbuilder"
)

// groupKey is one group by key. Both fields are escaped for sqlbuilder.
type groupKey struct {
	expr  string
	alias string
}

func newGroupKey(i int, name string, columnExpr string) groupKey {
	return groupKey{
		expr:  sqlbuilder.Escape(fmt.Sprintf("toString(%s)", columnExpr)),
		alias: sqlbuilder.Escape(groupByColumnAlias(i, name)),
	}
}

func (k groupKey) selectColumn() string {
	return fmt.Sprintf("any(%s) AS %s", k.expr, k.alias)
}

// groupByHash groups by one fixed size number, which ClickHouse aggregates
// faster than strings. The tuple is required: cityHash64 of plain arguments is
// NULL as soon as one of them is, which would merge unrelated groups.
func groupByHash(keys []groupKey) []string {
	if len(keys) == 0 {
		return nil
	}

	exprs := make([]string, len(keys))
	for i, key := range keys {
		exprs[i] = key.expr
	}

	return []string{fmt.Sprintf("cityHash64(tuple(%s))", strings.Join(exprs, ", "))}
}

// limitCTECondition keeps the rows of the groups in __limit_cte. It compares the
// expressions because the aliases name aggregates, which WHERE does not accept.
func limitCTECondition(keys []groupKey) string {
	exprs := make([]string, len(keys))
	aliases := make([]string, len(keys))
	for i, key := range keys {
		exprs[i] = key.expr
		aliases[i] = key.alias
	}

	return fmt.Sprintf("(%s) GLOBAL IN (SELECT %s FROM __limit_cte)", strings.Join(exprs, ", "), strings.Join(aliases, ", "))
}
