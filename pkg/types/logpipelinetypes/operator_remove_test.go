package logpipelinetypes

import "testing"

func TestRemoveSpecValidate(t *testing.T) {
	testCases := []operatorSpecTestCase{
		{name: "Valid", spec: `{"field": "attributes.password"}`},
		{name: "InvalidField", spec: `{"field": "password"}`, errors: []FieldError{{Path: "field", Message: "must start with body, attributes or resource"}}},
		{name: "MissingField", spec: `{}`, errors: []FieldError{{Path: "field", Message: "is required"}}},
	}

	runOperatorSpecTestCases(t, OperatorTypeRemove, testCases)
}
