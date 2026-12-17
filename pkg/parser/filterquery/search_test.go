package filterquery

import (
	"testing"

	"github.com/stretchr/testify/assert"
)

func TestCallsSearch(t *testing.T) {
	testCases := []struct {
		name       string
		expression string
		want       bool
	}{
		{name: "Empty", expression: "", want: false},
		{name: "Unscoped", expression: "search('timeout')", want: true},
		{name: "Scoped", expression: "search('timeout', body, attribute)", want: true},
		{name: "UpperCase_SpaceBeforeParen", expression: "SEARCH ('timeout')", want: true},
		{name: "Nested_InOrGroup", expression: "service.name = 'api' AND (severity_text = 'ERROR' OR search('panic'))", want: true},
		{name: "QuotedValue", expression: "body CONTAINS 'search('", want: false},
		{name: "KeyPrefixedBySearch", expression: "search_term = 'x'", want: false},
		{name: "FieldPredicates", expression: "service.name = 'api' AND body CONTAINS 'timeout'", want: false},
		{name: "FullTextTerm", expression: "'search'", want: false},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			assert.Equal(t, testCase.want, CallsSearch(testCase.expression))
		})
	}
}
