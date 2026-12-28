package logpipelinetypes

import (
	"encoding/json"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestTraceParserSpec(t *testing.T) {
	testCases := []struct {
		name   string
		spec   string
		errMsg string
	}{
		{name: "ValidAll", spec: `{"traceId": {"parseFrom": {"name": "trace_id", "fieldContext": "attribute"}}, "spanId": {"parseFrom": {"name": "span_id", "fieldContext": "attribute"}}, "traceFlags": {"parseFrom": {"name": "flags", "fieldContext": "attribute"}}}`},
		{name: "ValidTraceId", spec: `{"traceId": {"parseFrom": {"name": "trace_id", "fieldContext": "attribute"}}, "spanId": null, "traceFlags": null}`},
		{name: "InvalidSpanId", spec: `{"spanId": {"parseFrom": {"name": "span", "fieldContext": "scope"}}}`, errMsg: "spanId.parseFrom.fieldContext: must be resource, attribute or body"},
		{name: "MissingParseFrom", spec: `{"traceId": {}}`, errMsg: "traceId.parseFrom.name: is required"},
		{name: "None", spec: `{"traceId": null, "spanId": null, "traceFlags": null}`, errMsg: "traceId: at least one of traceId, spanId and traceFlags must be set"},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			spec := operatorTraceParser{}.newSpec()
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
