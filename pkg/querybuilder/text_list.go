package querybuilder

import (
	qbtypes "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
	"github.com/huandu/go-sqlbuilder"
)

// maxExpandedValues is the longest list that is still compiled to one condition per value.
// ClickHouse spends longer planning a chain of hundreds than running the query.
const maxExpandedValues = 10

// LongTextList returns the items of value when it lists more text values than
// maxExpandedValues.
func LongTextList(value any) ([]any, bool) {
	values, ok := value.([]any)
	if !ok || len(values) <= maxExpandedValues {
		return nil, false
	}

	for _, item := range values {
		if _, isText := item.(string); !isText {
			return nil, false
		}
	}
	return values, true
}

// TextListCondition compiles FilterOperatorIn or FilterOperatorNotIn over a read that
// yields text.
func TextListCondition(sb *sqlbuilder.SelectBuilder, read string, operator qbtypes.FilterOperator, values []any) string {
	if operator == qbtypes.FilterOperatorNotIn {
		return sb.NotIn(read, values...)
	}
	return sb.In(read, values...)
}
