package querybuilder

import (
	"testing"

	qbtypes "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
	"github.com/huandu/go-sqlbuilder"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestLongTextList(t *testing.T) {
	letters := []any{"a", "b", "c", "d", "e", "f", "g", "h", "i", "j", "k"}

	testCases := []struct {
		name  string
		value any
		long  bool
	}{
		{name: "ElevenTexts", value: letters, long: true},
		{name: "TenTexts", value: letters[:10]},
		{name: "ElevenValues_OneNumber", value: append([]any{1.0}, letters[:10]...)},
		{name: "SingleText", value: "a"},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			values, isLong := LongTextList(testCase.value)

			assert.Equal(t, testCase.long, isLong)
			if testCase.long {
				assert.Equal(t, testCase.value, values)
			}
		})
	}
}

func TestTextListCondition(t *testing.T) {
	testCases := []struct {
		name     string
		operator qbtypes.FilterOperator
		expected string
	}{
		{name: "In", operator: qbtypes.FilterOperatorIn, expected: "WHERE labels['pod'] IN (?, ?)"},
		{name: "NotIn", operator: qbtypes.FilterOperatorNotIn, expected: "WHERE labels['pod'] NOT IN (?, ?)"},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			sb := sqlbuilder.NewSelectBuilder()
			sb.Where(TextListCondition(sb, "labels['pod']", testCase.operator, []any{"x", "y"}))

			sql, args := sb.BuildWithFlavor(sqlbuilder.ClickHouse)
			require.Equal(t, testCase.expected, sql)
			assert.Equal(t, []any{"x", "y"}, args)
		})
	}
}
