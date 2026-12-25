package logpipelinetypes

import (
	"encoding/json"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestRegexParserSpec(t *testing.T) {
	testCases := []struct {
		name   string
		spec   string
		errMsg string
	}{
		{name: "ValidDefaults", spec: `{"regex": "^(?P<level>\\w+)"}`},
		{name: "NoNamedGroup", spec: `{"regex": "^(\\w+)"}`, errMsg: "regex: must have at least one named capture group, like (?P<name>...)"},
		{name: "InvalidRegex", spec: `{"regex": "(?P<a>"}`, errMsg: "regex: error parsing regexp: missing closing ): `(?P<a>`"},
		{name: "MissingRegex", spec: `{}`, errMsg: "regex: is required"},
		{name: "InvalidParseFrom", spec: `{"regex": "(?P<a>.)", "parseFrom": {"name": "msg", "fieldContext": "scope"}}`, errMsg: "parseFrom.fieldContext: must be resource, attribute or body"},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			spec := operatorRegexParser{}.newSpec()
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
