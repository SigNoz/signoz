package logpipelinetypes

import (
	"encoding/json"
	"testing"

	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/SigNoz/signoz/pkg/valuer"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func attributeField(name string) telemetrytypes.TelemetryFieldKey {
	return telemetrytypes.TelemetryFieldKey{Name: name, FieldContext: telemetrytypes.FieldContextAttribute}
}

func TestLogPipelineSpecUnmarshalJSON(t *testing.T) {
	testCases := []struct {
		name   string
		json   string
		want   []LogPipelineOperator
		errMsg string
	}{
		{
			name: "TypedSpec",
			json: `{"operators": [{"name": "drop", "enabled": true, "config": {"kind": "remove", "spec": {"field": {"name": "password", "fieldContext": "attribute"}}}}]}`,
			want: []LogPipelineOperator{{Name: "drop", Enabled: new(true), Config: OperatorEnvelope{Kind: OperatorKindRemove, Spec: &RemoveSpec{Field: attributeField("password")}}}},
		},
		{
			name: "NoOperators",
			json: `{"operators": []}`,
			want: []LogPipelineOperator{},
		},
		{
			name: "MissingConfig_LeftForValidate",
			json: `{"operators": [{"name": "drop", "enabled": true}]}`,
			want: []LogPipelineOperator{{Name: "drop", Enabled: new(true)}},
		},
		{
			name: "MissingSpec_LeftForValidate",
			json: `{"operators": [{"name": "drop", "enabled": true, "config": {"kind": "remove"}}]}`,
			want: []LogPipelineOperator{{Name: "drop", Enabled: new(true), Config: OperatorEnvelope{Kind: OperatorKindRemove}}},
		},
		{
			name: "MissingKind_LeftForValidate",
			json: `{"operators": [{"name": "drop", "enabled": false, "config": {"spec": {}}}]}`,
			want: []LogPipelineOperator{{Name: "drop", Enabled: new(false)}},
		},
		{
			name: "UnknownKind_LeftForValidate",
			json: `{"operators": [{"name": "csv", "enabled": true, "config": {"kind": "csv_parser", "spec": {}}}]}`,
			want: []LogPipelineOperator{{Name: "csv", Enabled: new(true), Config: OperatorEnvelope{Kind: OperatorKind{valuer.NewString("csv_parser")}, Spec: json.RawMessage(`{}`)}}},
		},
		{
			name:   "WrongSpecFieldType",
			json:   `{"operators": [{"name": "r", "enabled": true, "config": {"kind": "remove", "spec": {"field": {"name": 1}}}}]}`,
			errMsg: "cannot unmarshal number into Go struct field RemoveSpec.field.name of type string",
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			var spec LogPipelineSpec
			err := json.Unmarshal([]byte(testCase.json), &spec)
			if testCase.errMsg != "" {
				assert.ErrorContains(t, err, testCase.errMsg)
				return
			}

			require.NoError(t, err)
			assert.Equal(t, testCase.want, spec.Operators)
		})
	}
}

func TestLogPipelineOperatorMarshalJSON(t *testing.T) {
	testCases := []struct {
		name     string
		operator LogPipelineOperator
		want     string
	}{
		{
			name:     "Remove",
			operator: LogPipelineOperator{Name: "drop", Enabled: new(true), Config: OperatorEnvelope{Kind: OperatorKindRemove, Spec: RemoveSpec{Field: attributeField("password")}}},
			want:     `{"name": "drop", "enabled": true, "config": {"kind": "remove", "spec": {"field": {"name": "password", "fieldContext": "attribute", "fieldDataType": "", "signal": ""}}}}`,
		},
		{
			name:     "Disabled",
			operator: LogPipelineOperator{Name: "drop-token", Enabled: new(false), Config: OperatorEnvelope{Kind: OperatorKindRemove, Spec: RemoveSpec{Field: attributeField("token")}}},
			want:     `{"name": "drop-token", "enabled": false, "config": {"kind": "remove", "spec": {"field": {"name": "token", "fieldContext": "attribute", "fieldDataType": "", "signal": ""}}}}`,
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			raw, err := json.Marshal(testCase.operator)
			require.NoError(t, err)
			assert.JSONEq(t, testCase.want, string(raw))
		})
	}
}

func TestValidateField(t *testing.T) {
	testCases := []struct {
		name   string
		field  telemetrytypes.TelemetryFieldKey
		errMsg string
	}{
		{name: "Attribute", field: telemetrytypes.TelemetryFieldKey{Name: "http.method", FieldContext: telemetrytypes.FieldContextAttribute}},
		{name: "Resource", field: telemetrytypes.TelemetryFieldKey{Name: "service.name", FieldContext: telemetrytypes.FieldContextResource}},
		{name: "BodyPath", field: telemetrytypes.TelemetryFieldKey{Name: "user.id", FieldContext: telemetrytypes.FieldContextBody}},
		{name: "LogsSignal", field: telemetrytypes.TelemetryFieldKey{Name: "level", FieldContext: telemetrytypes.FieldContextAttribute, Signal: telemetrytypes.SignalLogs}},
		{name: "DataTypeIgnored", field: telemetrytypes.TelemetryFieldKey{Name: "status", FieldContext: telemetrytypes.FieldContextAttribute, FieldDataType: telemetrytypes.FieldDataTypeInt64}},
		{name: "BlankName", field: telemetrytypes.TelemetryFieldKey{Name: " ", FieldContext: telemetrytypes.FieldContextAttribute}, errMsg: "field.name: is required"},
		{name: "NoContext", field: telemetrytypes.TelemetryFieldKey{Name: "user"}, errMsg: "field.fieldContext: must be resource, attribute or body"},
		{name: "ScopeContext", field: telemetrytypes.TelemetryFieldKey{Name: "name", FieldContext: telemetrytypes.FieldContextScope}, errMsg: "field.fieldContext: must be resource, attribute or body"},
		{name: "LogContext", field: telemetrytypes.TelemetryFieldKey{Name: "severity_text", FieldContext: telemetrytypes.FieldContextLog}, errMsg: "field.fieldContext: must be resource, attribute or body"},
		{name: "TracesSignal", field: telemetrytypes.TelemetryFieldKey{Name: "level", FieldContext: telemetrytypes.FieldContextAttribute, Signal: telemetrytypes.SignalTraces}, errMsg: "field.signal: must be logs"},
		{name: "Empty", errMsg: "field.name: is required"},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			err := validateField("field", testCase.field)
			if testCase.errMsg == "" {
				assert.NoError(t, err)
				return
			}

			assert.EqualError(t, err, testCase.errMsg)
		})
	}
}

func TestValidateFieldOrContext(t *testing.T) {
	testCases := []struct {
		name   string
		field  telemetrytypes.TelemetryFieldKey
		errMsg string
	}{
		{name: "WholeBody", field: telemetrytypes.TelemetryFieldKey{FieldContext: telemetrytypes.FieldContextBody}},
		{name: "WholeAttributes", field: telemetrytypes.TelemetryFieldKey{FieldContext: telemetrytypes.FieldContextAttribute}},
		{name: "NamedField", field: telemetrytypes.TelemetryFieldKey{Name: "payload", FieldContext: telemetrytypes.FieldContextAttribute}},
		{name: "NoContext", errMsg: "field.fieldContext: must be resource, attribute or body"},
		{name: "TracesSignal", field: telemetrytypes.TelemetryFieldKey{FieldContext: telemetrytypes.FieldContextBody, Signal: telemetrytypes.SignalTraces}, errMsg: "field.signal: must be logs"},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			err := validateFieldOrContext("field", testCase.field)
			if testCase.errMsg == "" {
				assert.NoError(t, err)
				return
			}

			assert.EqualError(t, err, testCase.errMsg)
		})
	}
}

func TestOperatorSpecToStanzaOperator(t *testing.T) {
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
			expected: []StanzaOperator{&GrokStanza{StanzaBase: StanzaBase{Type: "grok_parser", ID: "op", OnError: "send_quiet"}, Pattern: "%{WORD:verb}", ParseFrom: "body", ParseTo: "attributes"}},
		},
		{
			name:     "Regex_FromAttribute",
			operator: operatorRegex{},
			spec:     `{"regex": "^(?P<verb>\\w+) \"x\"", "parseFrom": {"name": "message", "fieldContext": "attribute"}, "parseTo": {"name": "parsed", "fieldContext": "attribute"}}`,
			expected: []StanzaOperator{&RegexStanza{StanzaBase: StanzaBase{Type: "regex_parser", ID: "op", OnError: "send_quiet"}, Regex: `^(?P<verb>\w+) "x"`, ParseFrom: `attributes["message"]`, ParseTo: `attributes["parsed"]`}},
		},
		{
			name:     "JSON_Flattening",
			operator: operatorJSON{},
			spec:     `{"parseFrom": {"name": "", "fieldContext": "body"}, "parseTo": {"name": "", "fieldContext": "attribute"}, "enableFlattening": true, "enablePaths": true, "pathPrefix": "p", "mapping": {}}`,
			expected: []StanzaOperator{&JSONStanza{StanzaBase: StanzaBase{Type: "json_parser", ID: "op", OnError: "send_quiet"}, ParseFrom: "body", ParseTo: "attributes", EnableFlattening: true, MaxFlatteningDepth: 1, EnablePaths: true, PathPrefix: "p"}},
		},
		{
			name:     "JSON_Mapping",
			operator: operatorJSON{},
			spec:     `{"parseFrom": {"name": "", "fieldContext": "body"}, "parseTo": {"name": "", "fieldContext": "attribute"}, "mapping": {"host": ["h1", "h2"], "trace_id": ["tid"], "severity": ["lvl"], "message": ["msg"]}}`,
			expected: []StanzaOperator{
				&JSONStanza{StanzaBase: StanzaBase{Type: "json_parser", ID: "op", OnError: "send_quiet"}, ParseFrom: "body", ParseTo: "attributes"},
				&MoveStanza{StanzaBase: StanzaBase{Type: "move", ID: "op-host-1", OnError: "send_quiet"}, From: `attributes["h2"]`, To: `resource["host.name"]`},
				&MoveStanza{StanzaBase: StanzaBase{Type: "move", ID: "op-host-0", OnError: "send_quiet"}, From: `attributes["h1"]`, To: `resource["host.name"]`},
				&TraceStanza{StanzaBase: StanzaBase{Type: "trace_parser", ID: "op-trace_id-0", OnError: "send_quiet"}, TraceID: &StanzaParseFrom{ParseFrom: `attributes["tid"]`}},
				&SeverityStanza{StanzaBase: StanzaBase{Type: "severity_parser", ID: "op-severity-0", OnError: "send_quiet"}, ParseFrom: `attributes["lvl"]`, Mapping: DefaultSeverityMapping},
				&MoveStanza{StanzaBase: StanzaBase{Type: "move", ID: "op-message-0", OnError: "send_quiet"}, From: `attributes["msg"]`, To: "body"},
			},
		},
		{
			name:     "Trace",
			operator: operatorTrace{},
			spec:     `{"traceId": {"parseFrom": {"name": "tid", "fieldContext": "attribute"}}, "spanId": {"parseFrom": {"name": "sid", "fieldContext": "body"}}}`,
			expected: []StanzaOperator{&TraceStanza{StanzaBase: StanzaBase{Type: "trace_parser", ID: "op"}, TraceID: &StanzaParseFrom{ParseFrom: `attributes["tid"]`}, SpanID: &StanzaParseFrom{ParseFrom: "body.sid"}}},
		},
		{
			name:     "Time_Epoch",
			operator: operatorTime{},
			spec:     `{"parseFrom": {"name": "ts", "fieldContext": "attribute"}, "layoutType": "epoch", "layout": "s.ms"}`,
			expected: []StanzaOperator{&TimeStanza{StanzaBase: StanzaBase{Type: "time_parser", ID: "op", OnError: "send_quiet"}, ParseFrom: `attributes["ts"]`, LayoutType: "epoch", Layout: "s.ms"}},
		},
		{
			name:     "Time_Strptime",
			operator: operatorTime{},
			spec:     `{"parseFrom": {"name": "ts", "fieldContext": "body"}, "layoutType": "strptime", "layout": "%Y-%m-%d"}`,
			expected: []StanzaOperator{&TimeStanza{StanzaBase: StanzaBase{Type: "time_parser", ID: "op", OnError: "send_quiet"}, ParseFrom: "body.ts", LayoutType: "strptime", Layout: "%Y-%m-%d"}},
		},
		{
			name:     "Severity",
			operator: operatorSeverity{},
			spec:     `{"parseFrom": {"name": "level", "fieldContext": "resource"}, "mapping": {"error": ["oops"]}, "overwriteText": true}`,
			expected: []StanzaOperator{&SeverityStanza{StanzaBase: StanzaBase{Type: "severity_parser", ID: "op", OnError: "send_quiet"}, ParseFrom: `resource["level"]`, Mapping: map[string][]string{"error": {"oops"}}, OverwriteText: true}},
		},
		{
			name:     "Add_Value",
			operator: operatorAdd{},
			spec:     `{"field": {"name": "env", "fieldContext": "resource"}, "value": "prod"}`,
			expected: []StanzaOperator{&AddStanza{StanzaBase: StanzaBase{Type: "add", ID: "op", OnError: "send_quiet"}, Field: `resource["env"]`, Value: "prod"}},
		},
		{
			name:     "Add_Expr",
			operator: operatorAdd{},
			spec:     `{"field": {"name": "bits", "fieldContext": "attribute"}, "expr": "attributes.bytes * 8"}`,
			expected: []StanzaOperator{&AddStanza{StanzaBase: StanzaBase{Type: "add", ID: "op", OnError: "send_quiet"}, Field: `attributes["bits"]`, Value: "EXPR(attributes.bytes * 8)"}},
		},
		{
			name:     "Remove",
			operator: operatorRemove{},
			spec:     `{"field": {"name": "a.b", "fieldContext": "attribute"}}`,
			expected: []StanzaOperator{&RemoveStanza{StanzaBase: StanzaBase{Type: "remove", ID: "op", OnError: "send_quiet"}, Field: `attributes["a.b"]`}},
		},
		{
			name:     "Move",
			operator: operatorMove{},
			spec:     `{"from": {"name": "msg", "fieldContext": "attribute"}, "to": {"name": "message", "fieldContext": "body"}}`,
			expected: []StanzaOperator{&MoveStanza{StanzaBase: StanzaBase{Type: "move", ID: "op", OnError: "send_quiet"}, From: `attributes["msg"]`, To: "body.message"}},
		},
		{
			name:     "Copy",
			operator: operatorCopy{},
			spec:     `{"from": {"name": "service.name", "fieldContext": "resource"}, "to": {"name": "service", "fieldContext": "attribute"}}`,
			expected: []StanzaOperator{&CopyStanza{StanzaBase: StanzaBase{Type: "copy", ID: "op", OnError: "send_quiet"}, From: `resource["service.name"]`, To: `attributes["service"]`}},
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			spec := testCase.operator.newSpec()
			require.NoError(t, json.Unmarshal([]byte(testCase.spec), spec))
			require.NoError(t, spec.Validate())

			compiled, err := spec.ToStanzaOperator("op")
			require.NoError(t, err)
			assert.Equal(t, testCase.expected, compiled)
		})
	}
}
