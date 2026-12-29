package logpipelinetypes

import (
	"encoding/json"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestMoveSpec(t *testing.T) {
	testCases := []struct {
		name   string
		spec   string
		errMsg string
	}{
		{name: "Valid", spec: `{"from": {"name": "host", "fieldContext": "attribute"}, "to": {"name": "host.name", "fieldContext": "resource"}}`},
		{name: "MissingFrom", spec: `{"to": {"name": "host.name", "fieldContext": "resource"}}`, errMsg: "from.name: is required"},
		{name: "TracesSignal", spec: `{"from": {"name": "host", "fieldContext": "attribute", "signal": "traces"}, "to": {"name": "host", "fieldContext": "attribute"}}`, errMsg: "from.signal: must be logs"},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			spec := operatorMove{}.newSpec()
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
