package logpipelinetypes

import (
	"encoding/json"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestJSONSpec(t *testing.T) {
	testCases := []struct {
		name   string
		spec   string
		errMsg string
	}{
		{name: "Valid", spec: `{"parseFrom": {"name": "", "fieldContext": "body"}, "parseTo": {"name": "", "fieldContext": "attribute"}, "mapping": {}}`},
		{name: "ValidNestedTarget", spec: `{"parseFrom": {"name": "payload", "fieldContext": "attribute"}, "parseTo": {"name": "payload", "fieldContext": "attribute"}, "mapping": {}}`},
		{name: "ValidMapping", spec: `{"parseFrom": {"name": "", "fieldContext": "body"}, "parseTo": {"name": "", "fieldContext": "attribute"}, "enableFlattening": true, "enablePaths": true, "pathPrefix": "app", "mapping": {"host": ["hostname"], "severity": ["level", "lvl"], "trace_id": ["traceId"]}}`},
		{name: "MissingMapping", spec: `{"parseFrom": {"name": "", "fieldContext": "body"}, "parseTo": {"name": "", "fieldContext": "attribute"}}`, errMsg: "mapping: is required"},
		{name: "InvalidMappingKey", spec: `{"parseFrom": {"name": "", "fieldContext": "body"}, "parseTo": {"name": "", "fieldContext": "attribute"}, "mapping": {"colour": ["c"]}}`, errMsg: `mapping: "colour" is not a mapping key; use one of host, service, environment, severity, trace_id, span_id, trace_flags, message`},
		{name: "MissingParseFrom", spec: `{"parseTo": {"name": "", "fieldContext": "attribute"}}`, errMsg: "parseFrom.fieldContext: must be resource, attribute or body"},
		{name: "MissingParseTo", spec: `{"parseFrom": {"name": "", "fieldContext": "body"}}`, errMsg: "parseTo.fieldContext: must be resource, attribute or body"},
		{name: "InvalidParseTo", spec: `{"parseFrom": {"name": "", "fieldContext": "body"}, "parseTo": {"fieldContext": "scope"}}`, errMsg: "parseTo.fieldContext: must be resource, attribute or body"},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			spec := operatorJSON{}.newSpec()
			require.NoError(t, json.Unmarshal([]byte(testCase.spec), spec))

			err := spec.Validate()
			if testCase.errMsg == "" {
				assert.NoError(t, err)
				return
			}

			assert.EqualError(t, err, testCase.errMsg)
		})
	}
}

func TestJSONMappingValidate(t *testing.T) {
	testCases := []struct {
		name    string
		mapping JSONMapping
		errMsg  string
	}{
		{name: "Nil", errMsg: "is required"},
		{name: "Empty", mapping: JSONMapping{}},
		{name: "KnownKeys", mapping: JSONMapping{"host": {"hostname"}, "message": {"msg", "log"}}},
		{name: "UnknownKey", mapping: JSONMapping{"colour": {"c"}}, errMsg: `"colour" is not a mapping key`},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			err := testCase.mapping.Validate()
			if testCase.errMsg == "" {
				assert.NoError(t, err)
				return
			}

			assert.ErrorContains(t, err, testCase.errMsg)
		})
	}
}
