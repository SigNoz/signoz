package logpipelinetypes

import (
	"testing"

	"github.com/stretchr/testify/assert"
)

func TestValidateFilter(t *testing.T) {
	testCases := []struct {
		name   string
		filter string
		errMsg string
	}{
		{name: "Equals", filter: `resource.service.name = 'nginx' AND body CONTAINS 'timeout'`},
		{name: "Comparisons", filter: `severity_number >= 17 AND severity_number < 21.5 OR severity_text != "ERROR"`},
		{name: "Lists", filter: `attribute.code IN [1, 2] AND attribute.env NOT IN ['dev', true, false]`},
		{name: "NegatedOperators", filter: `body NOT CONTAINS 'x' AND body REGEXP '^a' AND body.user.id NOT REGEXP 'b' AND attribute.a EXISTS AND NOT (attribute.b EXISTS)`},
		{name: "Grouping", filter: `NOT (attribute.a = 1 or (attribute.b <= 2 and attribute.c > 3))`},
		{name: "KeysWithDashAndSlash", filter: `resource.k8s.pod.label.app-kubernetes-io/name = 'x'`},
		{name: "IndexedKey", filter: `resource["service.name"] = 'x'`},
		{name: "Function", filter: `has(attribute.tags, 'a')`},
		{name: "SyntaxError", filter: `attribute.a =`, errMsg: "filter: "},
		{name: "UnknownOperator", filter: `attribute.a LIKE 'x%'`, errMsg: "filter: "},
		{name: "UnprefixedKey", filter: `service.name = 'x'`, errMsg: `filter: service.name: fields are`},
		{name: "PluralAttributes", filter: `attributes.a = 'x'`, errMsg: `filter: attributes.a: fields are`},
		{name: "BarewordValue", filter: `attribute.a = ERROR`, errMsg: `filter: ERROR: fields are`},
		{name: "BareRoot", filter: `resource = 'x'`, errMsg: `filter: resource: fields are`},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			err := validateFilter(testCase.filter)
			if testCase.errMsg == "" {
				assert.NoError(t, err)
				return
			}
			assert.ErrorContains(t, err, testCase.errMsg)
		})
	}
}
