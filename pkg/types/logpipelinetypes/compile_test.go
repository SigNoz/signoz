package logpipelinetypes

import (
	"encoding/json"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestOperatorSpecCompile(t *testing.T) {
	compileContext := CompileContext{MaxFlatteningDepth: 2}

	testCases := []struct {
		name     string
		operator Operator
		spec     string
		expected []StanzaOperator
	}{
		{
			name:     "Grok_BodyToAttributes",
			operator: operatorGrok{},
			spec:     `{"pattern": "%{WORD:verb}", "parseFrom": {"name": "", "fieldContext": "body"}, "parseTo": {"name": "", "fieldContext": "attribute"}}`,
			expected: []StanzaOperator{&StanzaGrokParser{StanzaBase: StanzaBase{Type: "grok_parser", ID: "op", If: "body != nil"}, Pattern: "%{WORD:verb}", ParseFrom: "body", ParseTo: "attributes"}},
		},
		{
			name:     "Regex_FromAttribute",
			operator: operatorRegex{},
			spec:     `{"regex": "^(?P<verb>\\w+) \"x\"", "parseFrom": {"name": "message", "fieldContext": "attribute"}, "parseTo": {"name": "parsed", "fieldContext": "attribute"}}`,
			expected: []StanzaOperator{&StanzaRegexParser{StanzaBase: StanzaBase{Type: "regex_parser", ID: "op", If: `attributes["message"] != nil && attributes["message"] matches "^(?P<verb>\\w+) \"x\""`}, Regex: `^(?P<verb>\w+) "x"`, ParseFrom: `attributes["message"]`, ParseTo: `attributes["parsed"]`}},
		},
		{
			name:     "JSON_Flattening",
			operator: operatorJSON{},
			spec:     `{"parseFrom": {"name": "", "fieldContext": "body"}, "parseTo": {"name": "", "fieldContext": "attribute"}, "enableFlattening": true, "enablePaths": true, "pathPrefix": "p", "mapping": {}}`,
			expected: []StanzaOperator{&StanzaJSONParser{StanzaBase: StanzaBase{Type: "json_parser", ID: "op", OnError: "send_quiet"}, ParseFrom: "body", ParseTo: "attributes", EnableFlattening: true, MaxFlatteningDepth: 2, EnablePaths: true, PathPrefix: "p"}},
		},
		{
			name:     "JSON_Mapping",
			operator: operatorJSON{},
			spec:     `{"parseFrom": {"name": "", "fieldContext": "body"}, "parseTo": {"name": "", "fieldContext": "attribute"}, "mapping": {"host": ["h1", "h2"], "trace_id": ["tid"], "severity": ["lvl"], "message": ["msg"]}}`,
			expected: []StanzaOperator{
				&StanzaJSONParser{StanzaBase: StanzaBase{Type: "json_parser", ID: "op", OnError: "send_quiet"}, ParseFrom: "body", ParseTo: "attributes"},
				&StanzaFromTo{StanzaBase: StanzaBase{Type: "move", ID: "op-host-1", OnError: "send_quiet", If: `attributes["h2"] != nil`}, From: `attributes["h2"]`, To: `resource["host.name"]`},
				&StanzaFromTo{StanzaBase: StanzaBase{Type: "move", ID: "op-host-0", OnError: "send_quiet", If: `attributes["h1"] != nil`}, From: `attributes["h1"]`, To: `resource["host.name"]`},
				&StanzaTraceParser{StanzaBase: StanzaBase{Type: "trace_parser", ID: "op-trace_id-0", OnError: "send_quiet"}, TraceID: &StanzaParseFrom{ParseFrom: `attributes["tid"]`}},
				&StanzaSeverityParser{StanzaBase: StanzaBase{Type: "severity_parser", ID: "op-severity-0", OnError: "send_quiet", If: `attributes["lvl"] != nil && ( type(attributes["lvl"]) == "string" || ( type(attributes["lvl"]) in ["int", "float"] && attributes["lvl"] == float(int(attributes["lvl"])) ) )`}, ParseFrom: `attributes["lvl"]`, Mapping: DefaultSeverityMapping},
				&StanzaFromTo{StanzaBase: StanzaBase{Type: "move", ID: "op-message-0", OnError: "send_quiet", If: `attributes["msg"] != nil`}, From: `attributes["msg"]`, To: "body"},
			},
		},
		{
			name:     "Trace",
			operator: operatorTrace{},
			spec:     `{"traceId": {"parseFrom": {"name": "tid", "fieldContext": "attribute"}}, "spanId": {"parseFrom": {"name": "sid", "fieldContext": "body"}}}`,
			expected: []StanzaOperator{&StanzaTraceParser{StanzaBase: StanzaBase{Type: "trace_parser", ID: "op"}, TraceID: &StanzaParseFrom{ParseFrom: `attributes["tid"]`}, SpanID: &StanzaParseFrom{ParseFrom: "body.sid"}}},
		},
		{
			name:     "Time_Epoch",
			operator: operatorTime{},
			spec:     `{"parseFrom": {"name": "ts", "fieldContext": "attribute"}, "layoutType": "epoch", "layout": "s.ms"}`,
			expected: []StanzaOperator{&StanzaTimeParser{StanzaBase: StanzaBase{Type: "time_parser", ID: "op", If: `attributes["ts"] != nil && string(attributes["ts"]) matches "^\\s*[0-9]+\\.[0-9]+\\s*$"`}, ParseFrom: `attributes["ts"]`, LayoutType: "epoch", Layout: "s.ms"}},
		},
		{
			name:     "Time_Strptime",
			operator: operatorTime{},
			spec:     `{"parseFrom": {"name": "ts", "fieldContext": "body"}, "layoutType": "strptime", "layout": "%Y-%m-%d"}`,
			expected: []StanzaOperator{&StanzaTimeParser{StanzaBase: StanzaBase{Type: "time_parser", ID: "op", If: `body?.ts != nil && body.ts matches "[0-9]{4}-[0-9]{2}-[0-9]{2}"`}, ParseFrom: "body.ts", LayoutType: "strptime", Layout: "%Y-%m-%d"}},
		},
		{
			name:     "Severity",
			operator: operatorSeverity{},
			spec:     `{"parseFrom": {"name": "level", "fieldContext": "resource"}, "mapping": {"error": ["oops"]}, "overwriteText": true}`,
			expected: []StanzaOperator{&StanzaSeverityParser{StanzaBase: StanzaBase{Type: "severity_parser", ID: "op", If: `resource["level"] != nil && ( type(resource["level"]) == "string" || ( type(resource["level"]) in ["int", "float"] && resource["level"] == float(int(resource["level"])) ) )`}, ParseFrom: `resource["level"]`, Mapping: map[string][]string{"error": {"oops"}}, OverwriteText: true}},
		},
		{
			name:     "Add_Value",
			operator: operatorAdd{},
			spec:     `{"field": {"name": "env", "fieldContext": "resource"}, "value": "prod"}`,
			expected: []StanzaOperator{&StanzaAdd{StanzaBase: StanzaBase{Type: "add", ID: "op"}, Field: `resource["env"]`, Value: "prod"}},
		},
		{
			name:     "Add_Expr",
			operator: operatorAdd{},
			spec:     `{"field": {"name": "bits", "fieldContext": "attribute"}, "expr": "attributes.bytes * 8"}`,
			expected: []StanzaOperator{&StanzaAdd{StanzaBase: StanzaBase{Type: "add", ID: "op", If: "(attributes?.bytes != nil)"}, Field: `attributes["bits"]`, Value: "EXPR(attributes.bytes * 8)"}},
		},
		{
			name:     "Remove",
			operator: operatorRemove{},
			spec:     `{"field": {"name": "a.b", "fieldContext": "attribute"}}`,
			expected: []StanzaOperator{&StanzaRemove{StanzaBase: StanzaBase{Type: "remove", ID: "op", If: `attributes["a.b"] != nil`}, Field: `attributes["a.b"]`}},
		},
		{
			name:     "Move",
			operator: operatorMove{},
			spec:     `{"from": {"name": "msg", "fieldContext": "attribute"}, "to": {"name": "message", "fieldContext": "body"}}`,
			expected: []StanzaOperator{&StanzaFromTo{StanzaBase: StanzaBase{Type: "move", ID: "op", If: `attributes["msg"] != nil`}, From: `attributes["msg"]`, To: "body.message"}},
		},
		{
			name:     "Copy",
			operator: operatorCopy{},
			spec:     `{"from": {"name": "service.name", "fieldContext": "resource"}, "to": {"name": "service", "fieldContext": "attribute"}}`,
			expected: []StanzaOperator{&StanzaFromTo{StanzaBase: StanzaBase{Type: "copy", ID: "op", If: `resource["service.name"] != nil`}, From: `resource["service.name"]`, To: `attributes["service"]`}},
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
		expected  []StanzaOperator
		errMsg    string
	}{
		{
			name:      "ChainsEnabledOperators",
			filter:    `resource.service.name = 'checkout'`,
			operators: []LogPipelineOperator{remove("Drop A", &enabled), remove("b", &disabled), remove("c", &enabled)},
			expected: []StanzaOperator{
				&StanzaRouter{StanzaBase: StanzaBase{Type: "router", ID: "router_signoz"}, Routes: []StanzaRoute{{Output: "checkout-0-remove", Filter: `resource.service.name = 'checkout'`}}, Default: "noop"},
				&StanzaRemove{StanzaBase: StanzaBase{Type: "remove", ID: "checkout-0-remove", Output: "checkout-2-remove", If: `attributes["Drop A"] != nil`}, Field: `attributes["Drop A"]`},
				&StanzaRemove{StanzaBase: StanzaBase{Type: "remove", ID: "checkout-2-remove", If: `attributes["c"] != nil`}, Field: `attributes["c"]`},
				&StanzaBase{Type: "noop", ID: "noop"},
			},
		},
		{
			name:      "NoEnabledOperators",
			filter:    "attribute.a EXISTS",
			operators: []LogPipelineOperator{remove("a", &disabled)},
		},
		{
			name:      "FilterNotComparison",
			filter:    `'checkout'`,
			operators: []LogPipelineOperator{remove("a", &enabled)},
			errMsg:    `filter: expected bool, but got string`,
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
