package logpipelinetypes

import (
	"encoding/json"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestJSONParserSpec(t *testing.T) {
	testCases := []struct {
		name   string
		spec   string
		errMsg string
	}{
		{name: "ValidDefaults", spec: `{}`},
		{name: "ValidNestedTarget", spec: `{"parseFrom": {"name": "payload", "fieldContext": "attribute"}, "parseTo": {"name": "payload", "fieldContext": "attribute"}}`},
		{name: "ValidMapping", spec: `{"enableFlattening": true, "enablePaths": true, "pathPrefix": "app", "mapping": {"host": ["hostname"], "severity": ["level", "lvl"], "trace_id": ["traceId"]}}`},
		{name: "InvalidMappingKey", spec: `{"mapping": {"colour": ["c"]}}`, errMsg: `mapping: "colour" is not a mapping key; use one of host, service, environment, severity, trace_id, span_id, trace_flags, message`},
		{name: "InvalidParseTo", spec: `{"parseTo": {"fieldContext": "scope"}}`, errMsg: "parseTo.fieldContext: must be resource, attribute or body"},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			spec := operatorJSONParser{}.newSpec()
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
