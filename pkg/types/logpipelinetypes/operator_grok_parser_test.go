package logpipelinetypes

import (
	"encoding/json"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestGrokParserSpec(t *testing.T) {
	testCases := []struct {
		name   string
		spec   string
		errMsg string
	}{
		{name: "ValidDefaults", spec: `{"pattern": "%{IP:client} %{WORD:method}"}`},
		{name: "UnknownPattern", spec: `{"pattern": "%{NOPE:x}"}`, errMsg: "pattern: no pattern found for %{NOPE}"},
		{name: "MissingPattern", spec: `{}`, errMsg: "pattern: is required"},
		{name: "InvalidParseTo", spec: `{"pattern": "%{IP:client}", "parseTo": {"fieldContext": "log"}}`, errMsg: "parseTo.fieldContext: must be resource, attribute or body"},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			spec := operatorGrokParser{}.newSpec()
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
