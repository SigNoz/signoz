package impllogpipeline

import (
	"context"
	"encoding/json"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/SigNoz/signoz/pkg/types/logpipelinetypes"
	"github.com/SigNoz/signoz/pkg/types/pipelinetypes"
)

func TestValidateCollectorConfig(t *testing.T) {
	everyOperator := `{"operators": [
		{"name": "grok", "enabled": true, "config": {"kind": "grok_parser", "spec": {"pattern": "%{WORD:verb}"}}},
		{"name": "regex", "enabled": true, "config": {"kind": "regex_parser", "spec": {"regex": "^(?P<verb>\\w+)"}}},
		{"name": "json", "enabled": true, "config": {"kind": "json_parser", "spec": {"enableFlattening": true, "mapping": {"host": ["h"], "service": ["s"], "environment": ["e"], "severity": ["l"], "trace_id": ["t"], "span_id": ["sp"], "trace_flags": ["f"], "message": ["m"]}}}},
		{"name": "trace", "enabled": true, "config": {"kind": "trace_parser", "spec": {"traceId": {"parseFrom": {"name": "tid", "fieldContext": "attribute"}}}}},
		{"name": "time", "enabled": true, "config": {"kind": "time_parser", "spec": {"parseFrom": {"name": "ts", "fieldContext": "attribute"}, "layoutType": "strptime", "layout": "%Y-%m-%d"}}},
		{"name": "severity", "enabled": true, "config": {"kind": "severity_parser", "spec": {"parseFrom": {"name": "level", "fieldContext": "attribute"}, "mapping": {"error": ["oops"]}}}},
		{"name": "add", "enabled": true, "config": {"kind": "add", "spec": {"field": {"name": "bits", "fieldContext": "attribute"}, "expr": "attributes.bytes * 8"}}},
		{"name": "copy", "enabled": true, "config": {"kind": "copy", "spec": {"from": {"name": "a", "fieldContext": "attribute"}, "to": {"name": "b", "fieldContext": "body"}}}},
		{"name": "move", "enabled": true, "config": {"kind": "move", "spec": {"from": {"name": "b", "fieldContext": "body"}, "to": {"name": "c", "fieldContext": "resource"}}}},
		{"name": "remove", "enabled": true, "config": {"kind": "remove", "spec": {"field": {"name": "c", "fieldContext": "resource"}}}}
	]}`
	compile := func(name string, operators string) *logpipelinetypes.CollectorConfig {
		var spec logpipelinetypes.LogPipelineSpec
		require.NoError(t, json.Unmarshal([]byte(operators), &spec))
		require.NoError(t, spec.Validate())

		config, err := logpipelinetypes.NewCollectorConfig([]*logpipelinetypes.LogPipeline{{Name: name, State: logpipelinetypes.StateEnabled, Filter: `resource["service.name"] == "checkout"`, Spec: spec}}, logpipelinetypes.CompileContext{MaxFlatteningDepth: 1})
		require.NoError(t, err)
		return config
	}

	testCases := []struct {
		name   string
		config *logpipelinetypes.CollectorConfig
		errMsg string
	}{
		{name: "EveryOperatorType", config: compile("every", everyOperator)},
		{
			name: "UnknownOutput",
			config: &logpipelinetypes.CollectorConfig{
				Processors:     map[string]pipelinetypes.Processor{"signozlogspipeline/pipeline_broken": {Operators: []pipelinetypes.PipelineOperator{{Type: "noop", ID: "a", Output: "missing"}}}},
				ProcessorNames: []string{"signozlogspipeline/pipeline_broken"},
			},
			errMsg: `processor "signozlogspipeline/pipeline_broken" does not load: couldn't build "signozlogspipeline" processor operator 'missing' does not exist`,
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			err := validateCollectorConfig(context.Background(), testCase.config)
			if testCase.errMsg == "" {
				assert.NoError(t, err)
				return
			}
			assert.ErrorContains(t, err, testCase.errMsg)
		})
	}
}
