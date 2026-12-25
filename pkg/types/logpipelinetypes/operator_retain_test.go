package logpipelinetypes

import (
	"encoding/json"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestRetainSpec(t *testing.T) {
	testCases := []struct {
		name   string
		spec   string
		errMsg string
	}{
		{name: "Valid", spec: `{"fields": [{"name": "level", "fieldContext": "attribute"}, {"name": "service.name", "fieldContext": "resource"}]}`},
		{name: "Empty", spec: `{"fields": []}`, errMsg: "fields: is required"},
		{name: "InvalidField", spec: `{"fields": [{"name": "level", "fieldContext": "attribute"}, {"name": ""}]}`, errMsg: "fields[1].name: is required"},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			spec := operatorRetain{}.newSpec()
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
