package logpipelinetypes

import (
	"testing"

	"github.com/stretchr/testify/assert"
)

func TestFieldPathValidate(t *testing.T) {
	testCases := []struct {
		name   string
		path   FieldPath
		errMsg string
	}{
		{name: "Body", path: "body"},
		{name: "Attributes", path: "attributes"},
		{name: "BodyNested", path: "body.user.id"},
		{name: "AttributesDotted", path: "attributes.level"},
		{name: "AttributesBracket", path: `attributes["http.method"]`},
		{name: "ResourceBracket", path: `resource["service.name"]`},
		{name: "Mixed", path: `attributes.test["a.b"].value`},
		{name: "Empty", path: "", errMsg: "is required"},
		{name: "UnknownRoot", path: "message", errMsg: "must start with body, attributes or resource"},
		{name: "RootPrefixOnly", path: "bodyx", errMsg: "must start with body, attributes or resource"},
		{name: "Expression", path: "attributes.a + 1", errMsg: "must be a field"},
		{name: "IndexNotString", path: "attributes[0]", errMsg: "must be a field"},
		{name: "FunctionCall", path: "lower(attributes.a)", errMsg: "must be a field"},
		{name: "Unparseable", path: "attributes.(", errMsg: "must be a field"},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			err := testCase.path.Validate()
			if testCase.errMsg == "" {
				assert.NoError(t, err)
				return
			}
			assert.ErrorContains(t, err, testCase.errMsg)
		})
	}
}
