package logpipelinetypes

import "testing"

func TestRemoveSpecValidate(t *testing.T) {
	testCases := []operatorSpecTestCase{
		{name: "Valid", spec: `{"field": {"name": "password", "fieldContext": "attribute"}}`},
		{name: "InvalidField", spec: `{"field": {"name": "password", "fieldContext": "scope"}}`, errors: []FieldError{{Path: "field.fieldContext", Message: "must be resource, attribute or body"}}},
		{name: "MissingField", spec: `{}`, errors: []FieldError{{Path: "field.name", Message: "is required"}, {Path: "field.fieldContext", Message: "must be resource, attribute or body"}}},
	}

	runOperatorSpecTestCases(t, OperatorTypeRemove, testCases)
}
