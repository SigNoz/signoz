package logpipelinetypes

import (
	"encoding/json"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestCopySpec(t *testing.T) {
	testCases := []struct {
		name   string
		spec   string
		errMsg string
	}{
		{name: "Valid", spec: `{"from": {"name": "user", "fieldContext": "body"}, "to": {"name": "user.id", "fieldContext": "attribute"}}`},
		{name: "MissingTo", spec: `{"from": {"name": "user", "fieldContext": "body"}}`, errMsg: "to.name: is required"},
		{name: "ScopeFrom", spec: `{"from": {"name": "user", "fieldContext": "scope"}, "to": {"name": "user", "fieldContext": "attribute"}}`, errMsg: "from.fieldContext: must be resource, attribute or body"},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			spec := operatorCopy{}.newSpec()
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
