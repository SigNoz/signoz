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
		{name: "NegatedOperators", filter: `body NOT CONTAINS 'x' AND body REGEXP '^a' AND body.user.id NOT REGEXP 'b' AND attribute.a EXISTS AND attribute.b NOT EXISTS`},
		{name: "Grouping", filter: `NOT (attribute.a = 1 or (attribute.b <= 2 and attribute.c > 3))`},
		{name: "KeysWithDashAndSlash", filter: `resource.k8s.pod.label.app-kubernetes-io/name = 'x'`},
		{name: "Escapes", filter: `attribute.a = 'it\'s \\ here'`},
		{name: "DoubleEquals", filter: `attribute.a == 1`, errMsg: `filter: attribute.a: operator "==" is not supported`},
		{name: "AngleBracketNotEquals", filter: `attribute.a <> 1`, errMsg: `filter: attribute.a: operator "<>" is not supported`},
		{name: "Like", filter: `attribute.a LIKE 'x%'`, errMsg: `filter: attribute.a: operator "LIKE" is not supported`},
		{name: "Between", filter: `attribute.a BETWEEN 1 AND 5`, errMsg: `filter: attribute.a: operator "BETWEEN" is not supported`},
		{name: "SingularContains", filter: `attribute.a contain 'x'`, errMsg: `filter: attribute.a: operator "contain" is not supported`},
		{name: "SingularExists", filter: `attribute.a exist`, errMsg: `filter: attribute.a: operator "exist" is not supported`},
		{name: "InParentheses", filter: `attribute.a IN ('a')`, errMsg: `filter: attribute.a: list values in [ ]`},
		{name: "InWithoutList", filter: `attribute.a NOT IN 'a'`, errMsg: `filter: attribute.a: list values in [ ]`},
		{name: "ImplicitAnd", filter: `attribute.a = 1 attribute.b = 2`, errMsg: "filter: join conditions with AND or OR"},
		{name: "NotWithoutParentheses", filter: `NOT attribute.a = 1`, errMsg: "filter: attribute.a: write NOT (...)"},
		{name: "Function", filter: `has(attribute.tags, 'a')`, errMsg: `filter: "has(attribute.tags,'a')" is not a comparison`},
		{name: "Search", filter: `search('x')`, errMsg: `filter: "search('x')" is not a comparison`},
		{name: "FullText", filter: `'timeout'`, errMsg: `filter: "'timeout'" is not a comparison`},
		{name: "BareKey", filter: `attribute.a`, errMsg: `filter: "attribute.a" is not a comparison`},
		{name: "UnprefixedKey", filter: `service.name = 'x'`, errMsg: `filter: service.name: fields are resource.<key>, attribute.<key>, body, body.<path>, severity_text and severity_number`},
		{name: "PluralAttributes", filter: `attributes.a = 'x'`, errMsg: `filter: attributes.a: fields are resource.<key>, attribute.<key>, body, body.<path>, severity_text and severity_number`},
		{name: "BodyKeyWithDash", filter: `body.a-b = 'x'`, errMsg: `filter: body.a-b: fields are resource.<key>, attribute.<key>, body, body.<path>, severity_text and severity_number`},
		{name: "BarewordValue", filter: `attribute.a = nil`, errMsg: `filter: attribute.a: quote the value nil`},
		{name: "UppercaseBool", filter: `attribute.a = TRUE`, errMsg: `filter: attribute.a: write TRUE in lowercase`},
		{name: "UnknownEscape", filter: `body REGEXP '^\d+'`, errMsg: `filter: body: only the escapes \\ and \' are allowed in strings`},
		{name: "DoubleAmpersand", filter: `attribute.a = 1 && attribute.b = 2`, errMsg: "filter: "},
		{name: "Comment", filter: `attribute.a = 1 /* b */`, errMsg: "filter: "},
		{name: "SyntaxError", filter: `attribute.a =`, errMsg: "filter: "},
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
