package logpipelinetypes

import (
	"encoding/json"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestGrokSpec(t *testing.T) {
	testCases := []struct {
		name   string
		spec   string
		errMsg string
	}{
		{name: "Valid", spec: `{"pattern": "%{IP:client} %{WORD:method}", "parseFrom": {"name": "", "fieldContext": "body"}, "parseTo": {"name": "", "fieldContext": "attribute"}}`},
		{name: "UnknownPattern", spec: `{"pattern": "%{NOPE:x}"}`, errMsg: "pattern: no pattern found for %{NOPE}"},
		{name: "MissingPattern", spec: `{}`, errMsg: "pattern: is required"},
		{name: "MissingParseFrom", spec: `{"pattern": "%{IP:client}", "parseTo": {"name": "", "fieldContext": "attribute"}}`, errMsg: "parseFrom.fieldContext: must be resource, attribute or body"},
		{name: "MissingParseTo", spec: `{"pattern": "%{IP:client}", "parseFrom": {"name": "", "fieldContext": "body"}}`, errMsg: "parseTo.fieldContext: must be resource, attribute or body"},
		{name: "InvalidParseTo", spec: `{"pattern": "%{IP:client}", "parseFrom": {"name": "", "fieldContext": "body"}, "parseTo": {"fieldContext": "log"}}`, errMsg: "parseTo.fieldContext: must be resource, attribute or body"},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			spec := operatorGrok{}.newSpec()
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

func TestGrokPatternValidate(t *testing.T) {
	testCases := []struct {
		name    string
		pattern GrokPattern
		errMsg  string
	}{
		{name: "Valid", pattern: "%{IP:client} %{WORD:method}"},
		{name: "Empty", pattern: "", errMsg: "is required"},
		{name: "UnknownPatternName", pattern: "%{NOPE:x}", errMsg: "NOPE"},
		{name: "InvalidRegex", pattern: "%{IP:client} (", errMsg: "missing closing )"},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			err := testCase.pattern.Validate()
			if testCase.errMsg == "" {
				assert.NoError(t, err)
				return
			}

			assert.ErrorContains(t, err, testCase.errMsg)
		})
	}
}
