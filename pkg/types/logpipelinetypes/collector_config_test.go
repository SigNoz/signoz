package logpipelinetypes

import (
	"context"
	"encoding/json"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestCollectorConfigValidate(t *testing.T) {
	everyOperator := `{"operators": [
		{"name": "grok", "enabled": true, "config": {"kind": "grok", "spec": {"pattern": "%{WORD:verb}", "parseFrom": {"name": "", "fieldContext": "body"}, "parseTo": {"name": "", "fieldContext": "attribute"}}}},
		{"name": "regex", "enabled": true, "config": {"kind": "regex", "spec": {"regex": "^(?P<verb>\\w+)", "parseFrom": {"name": "", "fieldContext": "body"}, "parseTo": {"name": "", "fieldContext": "attribute"}}}},
		{"name": "json", "enabled": true, "config": {"kind": "json", "spec": {"parseFrom": {"name": "", "fieldContext": "body"}, "parseTo": {"name": "", "fieldContext": "attribute"}, "enableFlattening": true, "mapping": {"host": ["h"], "service": ["s"], "environment": ["e"], "severity": ["l"], "trace_id": ["t"], "span_id": ["sp"], "trace_flags": ["f"], "message": ["m"]}}}},
		{"name": "trace", "enabled": true, "config": {"kind": "trace", "spec": {"traceId": {"parseFrom": {"name": "tid", "fieldContext": "attribute"}}}}},
		{"name": "time", "enabled": true, "config": {"kind": "time", "spec": {"parseFrom": {"name": "ts", "fieldContext": "attribute"}, "layoutType": "strptime", "layout": "%Y-%m-%d"}}},
		{"name": "severity", "enabled": true, "config": {"kind": "severity", "spec": {"parseFrom": {"name": "level", "fieldContext": "attribute"}, "mapping": {"error": ["oops"]}}}},
		{"name": "add", "enabled": true, "config": {"kind": "add", "spec": {"field": {"name": "bits", "fieldContext": "attribute"}, "expr": "attributes.bytes * 8"}}},
		{"name": "copy", "enabled": true, "config": {"kind": "copy", "spec": {"from": {"name": "a", "fieldContext": "attribute"}, "to": {"name": "b", "fieldContext": "body"}}}},
		{"name": "move", "enabled": true, "config": {"kind": "move", "spec": {"from": {"name": "b", "fieldContext": "body"}, "to": {"name": "c", "fieldContext": "resource"}}}},
		{"name": "remove", "enabled": true, "config": {"kind": "remove", "spec": {"field": {"name": "c", "fieldContext": "resource"}}}}
	]}`
	compile := func(name string, operators string) *CollectorConfig {
		var spec LogPipelineSpec
		require.NoError(t, json.Unmarshal([]byte(operators), &spec))
		require.NoError(t, spec.Validate())

		config, err := NewCollectorConfig([]*LogPipeline{{Name: name, State: StateEnabled, Filter: `resource.service.name = 'checkout'`, Spec: spec}}, CompileContext{MaxFlatteningDepth: 1})
		require.NoError(t, err)
		return config
	}

	testCases := []struct {
		name   string
		config *CollectorConfig
		errMsg string
	}{
		{name: "EveryOperatorType", config: compile("every", everyOperator)},
		{
			name: "UnknownOutput",
			config: &CollectorConfig{
				Processors: []CollectorProcessor{{Name: "signozlogspipeline/pipeline_broken", Operators: []StanzaOperator{{Type: "noop", ID: "a", Output: "missing"}}}},
			},
			errMsg: `processor "signozlogspipeline/pipeline_broken" does not load: couldn't build "signozlogspipeline" processor operator 'missing' does not exist`,
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			err := testCase.config.Validate(context.Background())
			if testCase.errMsg == "" {
				assert.NoError(t, err)
				return
			}
			assert.ErrorContains(t, err, testCase.errMsg)
		})
	}
}

func TestNewCollectorConfig(t *testing.T) {
	enabled := true
	newPipeline := func(name string, state State) *LogPipeline {
		return &LogPipeline{Name: name, State: state, Filter: "body EXISTS", Spec: LogPipelineSpec{Operators: []LogPipelineOperator{
			{Name: "a", Enabled: &enabled, Config: OperatorEnvelope{Kind: OperatorKindRemove, Spec: &RemoveSpec{Field: attributeField("a")}}},
		}}}
	}

	testCases := []struct {
		name      string
		pipelines []*LogPipeline
		expected  string
		errMsg    string
	}{
		{
			name:      "AnyState_InOrder",
			pipelines: []*LogPipeline{newPipeline("zeta", StateEnabled), newPipeline("alpha", StateDisabled)},
			expected: `processors:
    signozlogspipeline/pipeline_alpha:
        operators:
            - type: router
              id: router_signoz
              routes:
                - output: alpha-0-remove
                  filter: body EXISTS
              default: noop
            - type: remove
              id: alpha-0-remove
              if: attributes["a"] != nil
              field: attributes["a"]
            - type: noop
              id: noop
    signozlogspipeline/pipeline_zeta:
        operators:
            - type: router
              id: router_signoz
              routes:
                - output: zeta-0-remove
                  filter: body EXISTS
              default: noop
            - type: remove
              id: zeta-0-remove
              if: attributes["a"] != nil
              field: attributes["a"]
            - type: noop
              id: noop
service:
    pipelines:
        logs:
            processors:
                - signozlogspipeline/pipeline_zeta
                - signozlogspipeline/pipeline_alpha
`,
		},
		{
			name:      "Empty",
			pipelines: []*LogPipeline{{Name: "idle", Filter: "body EXISTS", Spec: LogPipelineSpec{Operators: []LogPipelineOperator{}}}},
			expected: `processors: {}
service:
    pipelines:
        logs:
            processors: []
`,
		},
		{
			name:      "InvalidPipeline",
			pipelines: []*LogPipeline{{Name: "broken", State: StateEnabled, Filter: "service.name = 'x'", Spec: newPipeline("x", StateEnabled).Spec}},
			errMsg:    `pipeline "broken": filter: service.name: fields are resource.<key>, attribute.<key>, body, body.<path>, severity_text and severity_number`,
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			config, err := NewCollectorConfig(testCase.pipelines, CompileContext{})
			if testCase.errMsg != "" {
				assert.EqualError(t, err, testCase.errMsg)
				return
			}
			require.NoError(t, err)

			first, err := config.YAML()
			require.NoError(t, err)
			assert.Equal(t, testCase.expected, string(first))

			again, err := NewCollectorConfig(testCase.pipelines, CompileContext{})
			require.NoError(t, err)
			second, err := again.YAML()
			require.NoError(t, err)
			assert.Equal(t, first, second)
		})
	}
}
