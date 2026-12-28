package logpipelinetypes

import (
	"encoding/json"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestSeverityParserSpec(t *testing.T) {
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
			spec := operatorSeverityParser{}.newSpec()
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
