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
