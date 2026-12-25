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
			name: "TypedSpecWithDefaults",
			json: `{"operators": [{"name": "level", "enabled": true, "config": {"kind": "regex_parser", "spec": {"regex": "^(?P<level>\\w+)"}}}]}`,
			want: []LogPipelineOperator{{Name: "level", Enabled: new(true), Config: OperatorEnvelope{Kind: OperatorKindRegexParser, Spec: &RegexParserSpec{
				Regex:     `^(?P<level>\w+)`,
				ParseFrom: telemetrytypes.TelemetryFieldKey{FieldContext: telemetrytypes.FieldContextBody},
				ParseTo:   telemetrytypes.TelemetryFieldKey{FieldContext: telemetrytypes.FieldContextAttribute},
			}}}},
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
