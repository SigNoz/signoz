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
		{name: "ValidRegex", spec: `{"patternType": "regex", "pattern": "^(?P<level>\\w+)", "parseFrom": {"name": "", "fieldContext": "body"}, "parseTo": {"name": "", "fieldContext": "attribute"}}`},
		{name: "ValidGrok", spec: `{"patternType": "grok", "pattern": "%{IP:client} %{WORD:method}", "parseFrom": {"name": "", "fieldContext": "body"}, "parseTo": {"name": "", "fieldContext": "attribute"}}`},
		{name: "MissingPatternType", spec: `{"pattern": "(?P<a>.)", "parseFrom": {"name": "", "fieldContext": "body"}, "parseTo": {"name": "", "fieldContext": "attribute"}}`, errMsg: "patternType: must be regex or grok"},
		{name: "UnknownPatternType", spec: `{"patternType": "glob", "pattern": "*", "parseFrom": {"name": "", "fieldContext": "body"}, "parseTo": {"name": "", "fieldContext": "attribute"}}`, errMsg: "patternType: must be regex or grok"},
		{name: "MissingPattern", spec: `{"patternType": "regex", "parseFrom": {"name": "", "fieldContext": "body"}, "parseTo": {"name": "", "fieldContext": "attribute"}}`, errMsg: "pattern: is required"},
		{name: "InvalidRegex", spec: `{"patternType": "regex", "pattern": "(?P<a>", "parseFrom": {"name": "", "fieldContext": "body"}, "parseTo": {"name": "", "fieldContext": "attribute"}}`, errMsg: "pattern: error parsing regexp: missing closing ): `(?P<a>`"},
		{name: "GrokPatternAsRegex", spec: `{"patternType": "regex", "pattern": "%{IP:client}", "parseFrom": {"name": "", "fieldContext": "body"}, "parseTo": {"name": "", "fieldContext": "attribute"}}`, errMsg: "pattern: must have at least one named capture group, like (?P<name>...)"},
		{name: "MissingParseFrom", spec: `{"patternType": "regex", "pattern": "(?P<a>.)", "parseTo": {"name": "", "fieldContext": "attribute"}}`, errMsg: "parseFrom.fieldContext: must be resource, attribute or body"},
		{name: "MissingParseTo", spec: `{"patternType": "regex", "pattern": "(?P<a>.)", "parseFrom": {"name": "", "fieldContext": "body"}}`, errMsg: "parseTo.fieldContext: must be resource, attribute or body"},
		{name: "InvalidParseFrom", spec: `{"patternType": "grok", "pattern": "%{IP:client}", "parseFrom": {"name": "msg", "fieldContext": "scope"}, "parseTo": {"name": "", "fieldContext": "attribute"}}`, errMsg: "parseFrom.fieldContext: must be resource, attribute or body"},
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
