package logpipelinetypes

import (
	"encoding/json"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestRemoveSpec(t *testing.T) {
	testCases := []struct {
		name   string
		spec   string
		errMsg string
	}{
		{name: "Valid", spec: `{"field": {"name": "password", "fieldContext": "attribute"}}`},
		{name: "InvalidField", spec: `{"field": {"name": "password", "fieldContext": "scope"}}`, errMsg: "field.fieldContext: must be resource, attribute or body"},
		{name: "MissingField", spec: `{}`, errMsg: "field.name: is required"},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			var spec RemoveSpec
			require.NoError(t, json.Unmarshal([]byte(testCase.spec), &spec))

			err := spec.Validate()
			if testCase.errMsg != "" {
				assert.EqualError(t, err, testCase.errMsg)
				return
			}

			require.NoError(t, err)

			raw, err := json.Marshal(spec)
			require.NoError(t, err)
			assert.JSONEq(t, `{"field": {"name": "password", "fieldContext": "attribute", "fieldDataType": "", "signal": ""}}`, string(raw))
		})
	}
}
