package logpipelinetypes

import (
	"testing"

	"github.com/stretchr/testify/assert"
)

func TestFilterKeys(t *testing.T) {
	testCases := []struct {
		name   string
		filter string
		want   []filterKey
	}{
		{name: "Index", filter: `resource["service.name"] == "a"`, want: []filterKey{{"resource", "service.name"}}},
		{name: "Dot", filter: `attributes.method == "GET"`, want: []filterKey{{"attributes", "method"}}},
		{name: "Nested", filter: `attributes.http.method == "GET"`, want: []filterKey{{"attributes", "http.method"}}},
		{name: "Membership", filter: `"method" in attributes`, want: []filterKey{{"attributes", "method"}}},
		{name: "Duplicate", filter: `attributes.a != nil and attributes["a"] == "x"`, want: []filterKey{{"attributes", "a"}}},
		{name: "InsideCall", filter: `lower(attributes.a) contains "x"`, want: []filterKey{{"attributes", "a"}}},
		{name: "OtherRoot", filter: `body.a == "x" and severity_text == "ERROR"`},
		{name: "DynamicKey", filter: `attributes[body] == "x"`},
		{name: "Unparsable", filter: `attributes[`},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			assert.ElementsMatch(t, testCase.want, filterKeys(testCase.filter))
		})
	}
}
