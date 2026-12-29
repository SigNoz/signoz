package logpipelinetypes

import (
	"encoding/json"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestSeveritySpec(t *testing.T) {
	testCases := []struct {
		name   string
		spec   string
		errMsg string
	}{
		{name: "Valid", spec: `{"parseFrom": {"name": "level", "fieldContext": "attribute"}, "mapping": {"error": ["E", "err"]}, "overwriteText": true}`},
		{name: "ValidEmptyMapping", spec: `{"parseFrom": {"name": "level", "fieldContext": "attribute"}, "mapping": {}}`},
		{name: "MissingMapping", spec: `{"parseFrom": {"name": "level", "fieldContext": "attribute"}}`, errMsg: "mapping: is required"},
		{name: "NullMapping", spec: `{"parseFrom": {"name": "level", "fieldContext": "attribute"}, "mapping": null}`, errMsg: "mapping: is required"},
		{name: "UnknownLevel", spec: `{"parseFrom": {"name": "level", "fieldContext": "attribute"}, "mapping": {"critical": ["crit"]}}`, errMsg: `mapping: "critical" is not a severity level; use one of trace, debug, info, warn, error, fatal`},
		{name: "MissingParseFrom", spec: `{}`, errMsg: "parseFrom.name: is required"},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			spec := operatorSeverity{}.newSpec()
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

func TestSeverityMappingValidate(t *testing.T) {
	testCases := []struct {
		name    string
		mapping SeverityMapping
		errMsg  string
	}{
		{name: "Nil", errMsg: "is required"},
		{name: "Empty", mapping: SeverityMapping{}},
		{name: "AllLevels", mapping: SeverityMapping{"trace": {"t"}, "debug": {"d"}, "info": {"i"}, "warn": {"w"}, "error": {"e"}, "fatal": {"f"}}},
		{name: "UnknownLevel", mapping: SeverityMapping{"critical": {"crit"}}, errMsg: `"critical" is not a severity level`},
		{name: "UppercaseLevel", mapping: SeverityMapping{"ERROR": {"E"}}, errMsg: `"ERROR" is not a severity level`},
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
