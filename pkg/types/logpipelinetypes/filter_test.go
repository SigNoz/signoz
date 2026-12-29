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
		{name: "NegatedOperators", filter: `body NOT CONTAINS 'x' AND body REGEXP '^a' AND body.user.id NOT REGEXP 'b'`},
		{name: "Grouping", filter: `NOT (attribute.a = 1 or (attribute.b <= 2 and attribute.c > 3))`},
		{name: "KeysWithDashAndSlash", filter: `resource.k8s.pod.label.app-kubernetes-io/name = 'x'`},
		{name: "IndexedKey", filter: `resource["service.name"] = 'x'`},
		{name: "Function", filter: `has(attribute.tags, 'a')`},
		{name: "UnprefixedKey", filter: `service.name = 'x' AND http.status_code >= 500`},
		{name: "SyntaxError", filter: `attribute.a =`, errMsg: "filter: "},
		{name: "Exists", filter: `attribute.a EXISTS`, errMsg: `unexpected token Identifier("EXISTS")`},
		{name: "NotExists", filter: `attribute.a NOT EXISTS`, errMsg: `unexpected token Identifier("EXISTS")`},
		{name: "UnknownOperator", filter: `attribute.a LIKE 'x%'`, errMsg: "filter: "},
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
