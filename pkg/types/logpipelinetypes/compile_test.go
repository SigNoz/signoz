package logpipelinetypes

import (
	"encoding/json"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/SigNoz/signoz/pkg/types/pipelinetypes"
)

func TestOperatorSpecCompile(t *testing.T) {
	compileContext := CompileContext{MaxFlatteningDepth: 2}

	testCases := []struct {
		name     string
		operator Operator
		spec     string
		expected []pipelinetypes.PipelineOperator
	}{
		{
			name:     "GrokParser_Defaults",
			operator: operatorGrokParser{},
			spec:     `{"pattern": "%{WORD:verb}"}`,
			expected: []pipelinetypes.PipelineOperator{{Type: "grok_parser", ID: "op", Pattern: "%{WORD:verb}", ParseFrom: "body", ParseTo: "attributes", If: "body != nil"}},
		},
		{
			name:     "RegexParser_FromAttribute",
			operator: operatorRegexParser{},
			spec:     `{"regex": "^(?P<verb>\\w+) \"x\"", "parseFrom": {"name": "message", "fieldContext": "attribute"}, "parseTo": {"name": "parsed", "fieldContext": "attribute"}}`,
			expected: []pipelinetypes.PipelineOperator{{Type: "regex_parser", ID: "op", Regex: `^(?P<verb>\w+) "x"`, ParseFrom: `attributes["message"]`, ParseTo: `attributes["parsed"]`, If: `attributes["message"] != nil && attributes["message"] matches "^(?P<verb>\\w+) \"x\""`}},
		},
		{
			name:     "JSONParser_Flattening",
			operator: operatorJSONParser{},
			spec:     `{"enableFlattening": true, "enablePaths": true, "pathPrefix": "p"}`,
			expected: []pipelinetypes.PipelineOperator{{Type: "json_parser", ID: "op", ParseFrom: "body", ParseTo: "attributes", OnError: "send_quiet", EnableFlattening: true, MaxFlatteningDepth: 2, EnablePaths: true, PathPrefix: "p"}},
		},
		{
			name:     "JSONParser_Mapping",
			operator: operatorJSONParser{},
			spec:     `{"mapping": {"host": ["h1", "h2"], "trace_id": ["tid"], "severity": ["lvl"], "message": ["msg"]}}`,
			expected: []pipelinetypes.PipelineOperator{
				{Type: "json_parser", ID: "op", ParseFrom: "body", ParseTo: "attributes", OnError: "send_quiet"},
				{Type: "move", ID: "op-host-1", OnError: "send_quiet", From: `attributes["h2"]`, To: `resource["host.name"]`, If: `attributes["h2"] != nil`},
				{Type: "move", ID: "op-host-0", OnError: "send_quiet", From: `attributes["h1"]`, To: `resource["host.name"]`, If: `attributes["h1"] != nil`},
				{Type: "trace_parser", ID: "op-trace_id-0", OnError: "send_quiet", TraceParser: &pipelinetypes.TraceParser{TraceId: &pipelinetypes.ParseFrom{ParseFrom: `attributes["tid"]`}}},
				{Type: "severity_parser", ID: "op-severity-0", OnError: "send_quiet", ParseFrom: `attributes["lvl"]`, Mapping: pipelinetypes.DefaultSeverityMapping, If: `attributes["lvl"] != nil && ( type(attributes["lvl"]) == "string" || ( type(attributes["lvl"]) in ["int", "float"] && attributes["lvl"] == float(int(attributes["lvl"])) ) )`},
				{Type: "move", ID: "op-message-0", OnError: "send_quiet", From: `attributes["msg"]`, To: "body", If: `attributes["msg"] != nil`},
			},
		},
		{
			name:     "TraceParser",
			operator: operatorTraceParser{},
			spec:     `{"traceId": {"parseFrom": {"name": "tid", "fieldContext": "attribute"}}, "spanId": {"parseFrom": {"name": "sid", "fieldContext": "body"}}}`,
			expected: []pipelinetypes.PipelineOperator{{Type: "trace_parser", ID: "op", TraceParser: &pipelinetypes.TraceParser{TraceId: &pipelinetypes.ParseFrom{ParseFrom: `attributes["tid"]`}, SpanId: &pipelinetypes.ParseFrom{ParseFrom: "body.sid"}}}},
		},
		{
			name:     "TimeParser_Epoch",
			operator: operatorTimeParser{},
			spec:     `{"parseFrom": {"name": "ts", "fieldContext": "attribute"}, "layoutType": "epoch", "layout": "s.ms"}`,
			expected: []pipelinetypes.PipelineOperator{{Type: "time_parser", ID: "op", ParseFrom: `attributes["ts"]`, LayoutType: "epoch", Layout: "s.ms", If: `attributes["ts"] != nil && string(attributes["ts"]) matches "^\\s*[0-9]+\\.[0-9]+\\s*$"`}},
		},
		{
			name:     "TimeParser_Strptime",
			operator: operatorTimeParser{},
			spec:     `{"parseFrom": {"name": "ts", "fieldContext": "body"}, "layoutType": "strptime", "layout": "%Y-%m-%d"}`,
			expected: []pipelinetypes.PipelineOperator{{Type: "time_parser", ID: "op", ParseFrom: "body.ts", LayoutType: "strptime", Layout: "%Y-%m-%d", If: `body?.ts != nil && body.ts matches "[0-9]{4}-[0-9]{2}-[0-9]{2}"`}},
		},
		{
			name:     "SeverityParser",
			operator: operatorSeverityParser{},
			spec:     `{"parseFrom": {"name": "level", "fieldContext": "resource"}, "mapping": {"error": ["oops"]}, "overwriteText": true}`,
			expected: []pipelinetypes.PipelineOperator{{Type: "severity_parser", ID: "op", ParseFrom: `resource["level"]`, Mapping: map[string][]string{"error": {"oops"}}, OverwriteSeverityText: true, If: `resource["level"] != nil && ( type(resource["level"]) == "string" || ( type(resource["level"]) in ["int", "float"] && resource["level"] == float(int(resource["level"])) ) )`}},
		},
		{
			name:     "Add_Value",
			operator: operatorAdd{},
			spec:     `{"field": {"name": "env", "fieldContext": "resource"}, "value": "prod"}`,
			expected: []pipelinetypes.PipelineOperator{{Type: "add", ID: "op", Field: `resource["env"]`, Value: "prod"}},
		},
		{
			name:     "Add_Expr",
			operator: operatorAdd{},
			spec:     `{"field": {"name": "bits", "fieldContext": "attribute"}, "expr": "attributes.bytes * 8"}`,
			expected: []pipelinetypes.PipelineOperator{{Type: "add", ID: "op", Field: `attributes["bits"]`, Value: "EXPR(attributes.bytes * 8)", If: "(attributes?.bytes != nil)"}},
		},
		{
			name:     "Remove",
			operator: operatorRemove{},
			spec:     `{"field": {"name": "a.b", "fieldContext": "attribute"}}`,
			expected: []pipelinetypes.PipelineOperator{{Type: "remove", ID: "op", Field: `attributes["a.b"]`, If: `attributes["a.b"] != nil`}},
		},
		{
			name:     "Move",
			operator: operatorMove{},
			spec:     `{"from": {"name": "msg", "fieldContext": "attribute"}, "to": {"name": "message", "fieldContext": "body"}}`,
			expected: []pipelinetypes.PipelineOperator{{Type: "move", ID: "op", From: `attributes["msg"]`, To: "body.message", If: `attributes["msg"] != nil`}},
		},
		{
			name:     "Copy",
			operator: operatorCopy{},
			spec:     `{"from": {"name": "service.name", "fieldContext": "resource"}, "to": {"name": "service", "fieldContext": "attribute"}}`,
			expected: []pipelinetypes.PipelineOperator{{Type: "copy", ID: "op", From: `resource["service.name"]`, To: `attributes["service"]`, If: `resource["service.name"] != nil`}},
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			spec := testCase.operator.newSpec()
			require.NoError(t, json.Unmarshal([]byte(testCase.spec), spec))
			require.NoError(t, spec.Validate())

			compiled, err := spec.Compile("op", compileContext)
			require.NoError(t, err)
			assert.Equal(t, testCase.expected, compiled)
		})
	}
}

func TestLogPipelineCompile(t *testing.T) {
	enabled, disabled := true, false
	remove := func(name string, on *bool) LogPipelineOperator {
		return LogPipelineOperator{Name: name, Enabled: on, Config: OperatorEnvelope{Kind: OperatorKindRemove, Spec: &RemoveSpec{Field: attributeField(name)}}}
	}

	testCases := []struct {
		name      string
		filter    string
		operators []LogPipelineOperator
		expected  []pipelinetypes.PipelineOperator
		errMsg    string
	}{
		{
			name:      "ChainsEnabledOperators",
			filter:    `resource["service.name"] == "checkout"`,
			operators: []LogPipelineOperator{remove("Drop A", &enabled), remove("b", &disabled), remove("c", &enabled)},
			expected: []pipelinetypes.PipelineOperator{
				{Type: "router", ID: "router_signoz", Routes: &[]pipelinetypes.Route{{Output: "checkout-drop-a", Expr: `resource["service.name"] == "checkout"`}}, Default: "noop"},
				{Type: "remove", ID: "checkout-drop-a", Output: "checkout-c", Field: `attributes["Drop A"]`, If: `attributes["Drop A"] != nil`},
				{Type: "remove", ID: "checkout-c", Field: `attributes["c"]`, If: `attributes["c"] != nil`},
				{Type: "noop", ID: "noop"},
			},
		},
		{
			name:      "NoEnabledOperators",
			filter:    "true",
			operators: []LogPipelineOperator{remove("a", &disabled)},
		},
		{
			name:      "FilterNotBool",
			filter:    `"checkout"`,
			operators: []LogPipelineOperator{remove("a", &enabled)},
			errMsg:    "filter: expected bool, but got string",
		},
		{
			name:      "OperatorIDsCollide",
			filter:    "true",
			operators: []LogPipelineOperator{remove("drop a", &enabled), remove("Drop-A", &disabled)},
			errMsg:    `spec.operators[1].name: "Drop-A" gives the same operator id as spec.operators[0]`,
		},
		{
			name:      "OperatorNameWithoutLetters",
			filter:    "true",
			operators: []LogPipelineOperator{remove("!!", &enabled)},
			errMsg:    "spec.operators[0].name: must contain a letter or a digit",
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			pipeline := &LogPipeline{Name: "checkout", Filter: testCase.filter, Spec: LogPipelineSpec{Operators: testCase.operators}}

			compiled, err := pipeline.Compile(CompileContext{})
			if testCase.errMsg != "" {
				assert.EqualError(t, err, testCase.errMsg)
				return
			}
			require.NoError(t, err)
			assert.Equal(t, testCase.expected, compiled)
		})
	}
}

func TestNewCollectorConfig(t *testing.T) {
	enabled := true
	newPipeline := func(name string, state State) *LogPipeline {
		return &LogPipeline{Name: name, State: state, Filter: "true", Spec: LogPipelineSpec{Operators: []LogPipelineOperator{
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
			name:      "EnabledOnly_InOrder",
			pipelines: []*LogPipeline{newPipeline("zeta", StateEnabled), newPipeline("off", StateDisabled), newPipeline("alpha", StateEnabled)},
			expected: `processors:
    signozlogspipeline/pipeline_alpha:
        operators:
            - type: router
              id: router_signoz
              routes:
                - output: alpha-a
                  expr: "true"
              default: noop
            - type: remove
              id: alpha-a
              if: attributes["a"] != nil
              field: attributes["a"]
            - type: noop
              id: noop
    signozlogspipeline/pipeline_zeta:
        operators:
            - type: router
              id: router_signoz
              routes:
                - output: zeta-a
                  expr: "true"
              default: noop
            - type: remove
              id: zeta-a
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
			pipelines: []*LogPipeline{newPipeline("off", StateDisabled)},
			expected: `processors: {}
service:
    pipelines:
        logs:
            processors: []
`,
		},
		{
			name:      "InvalidPipeline",
			pipelines: []*LogPipeline{{Name: "broken", State: StateEnabled, Filter: "1 +", Spec: newPipeline("x", StateEnabled).Spec}},
			errMsg: `pipeline "broken": filter: unexpected token EOF (1:3)
 | 1 +
 | ..^`,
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
