package logpipelinetypes

import (
	"encoding/json"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestRegexSpec(t *testing.T) {
	testCases := []struct {
		name   string
		spec   string
		errMsg string
	}{
		{name: "Valid", spec: `{"regex": "^(?P<level>\\w+)", "parseFrom": {"name": "", "fieldContext": "body"}, "parseTo": {"name": "", "fieldContext": "attribute"}}`},
		{name: "NoNamedGroup", spec: `{"regex": "^(\\w+)"}`, errMsg: "regex: must have at least one named capture group, like (?P<name>...)"},
		{name: "InvalidRegex", spec: `{"regex": "(?P<a>"}`, errMsg: "regex: error parsing regexp: missing closing ): `(?P<a>`"},
		{name: "MissingRegex", spec: `{}`, errMsg: "regex: is required"},
		{name: "MissingParseFrom", spec: `{"regex": "(?P<a>.)", "parseTo": {"name": "", "fieldContext": "attribute"}}`, errMsg: "parseFrom.fieldContext: must be resource, attribute or body"},
		{name: "MissingParseTo", spec: `{"regex": "(?P<a>.)", "parseFrom": {"name": "", "fieldContext": "body"}}`, errMsg: "parseTo.fieldContext: must be resource, attribute or body"},
		{name: "InvalidParseFrom", spec: `{"regex": "(?P<a>.)", "parseFrom": {"name": "msg", "fieldContext": "scope"}}`, errMsg: "parseFrom.fieldContext: must be resource, attribute or body"},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			spec := operatorRegex{}.newSpec()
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

func TestRegexValidate(t *testing.T) {
	testCases := []struct {
		name   string
		regex  Regex
		errMsg string
	}{
		{name: "Valid", regex: `^(?P<level>\w+)$`},
		{name: "Empty", regex: "", errMsg: "is required"},
		{name: "Unclosed", regex: "(?P<a>", errMsg: "missing closing )"},
		{name: "NamedAndUnnamedGroups", regex: `^(?P<a>\w+) (\d) (?P<b>.*)$`},
		{name: "NoGroup", regex: `^\w+$`, errMsg: "must have at least one named capture group"},
		{name: "UnnamedGroupOnly", regex: `^(\w+)$`, errMsg: "must have at least one named capture group"},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			err := testCase.regex.Validate()
			if testCase.errMsg == "" {
				assert.NoError(t, err)
				return
			}

			assert.ErrorContains(t, err, testCase.errMsg)
		})
	}
}
