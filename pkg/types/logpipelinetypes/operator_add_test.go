package logpipelinetypes

import (
	"encoding/json"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestAddSpec(t *testing.T) {
	testCases := []struct {
		name   string
		spec   string
		errMsg string
	}{
		{name: "ValidExpr", spec: `{"field": {"name": "bits", "fieldContext": "attribute"}, "expr": "attributes.bytes * 8"}`},
		{name: "ValidValue", spec: `{"field": {"name": "env", "fieldContext": "attribute"}, "value": "prod"}`},
		{name: "InvalidExpr", spec: `{"field": {"name": "env", "fieldContext": "attribute"}, "expr": "attributes.("}`, errMsg: `expr: is not a valid expression: expected name (1:12)
 | attributes.(
 | ...........^`},
		{name: "MissingField", spec: `{"value": "prod"}`, errMsg: "field.name: is required"},
		{name: "Neither", spec: `{"field": {"name": "env", "fieldContext": "attribute"}}`, errMsg: "value: exactly one of value and expr must be set"},
		{name: "ValueAndExpr", spec: `{"field": {"name": "env", "fieldContext": "attribute"}, "value": "prod", "expr": "'prod'"}`, errMsg: "value: exactly one of value and expr must be set"},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			spec := operatorAdd{}.newSpec()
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
