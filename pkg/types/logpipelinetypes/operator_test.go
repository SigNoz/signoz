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
		want   []OperatorEnvelope
		errMsg string
	}{
		{
			name: "TypedSpec",
			json: `{"operators": [{"type": "remove", "name": "drop", "enabled": true, "spec": {"field": {"name": "password", "fieldContext": "attribute"}}}]}`,
			want: []OperatorEnvelope{{Type: OperatorTypeRemove, Name: "drop", Enabled: new(true), Spec: &RemoveSpec{Field: attributeField("password")}}},
		},
		{
			name: "NoOperators",
			json: `{"operators": []}`,
			want: []OperatorEnvelope{},
		},
		{
			name: "MissingSpec_LeftForValidate",
			json: `{"operators": [{"type": "remove", "name": "drop", "enabled": true}]}`,
			want: []OperatorEnvelope{{Type: OperatorTypeRemove, Name: "drop", Enabled: new(true)}},
		},
		{
			name: "MissingType_LeftForValidate",
			json: `{"operators": [{"name": "drop", "enabled": false, "spec": {}}]}`,
			want: []OperatorEnvelope{{Name: "drop", Enabled: new(false)}},
		},
		{
			name: "UnknownType_LeftForValidate",
			json: `{"operators": [{"type": "csv_parser", "name": "csv", "enabled": true, "spec": {}}]}`,
			want: []OperatorEnvelope{{Type: OperatorType{valuer.NewString("csv_parser")}, Name: "csv", Enabled: new(true), Spec: json.RawMessage(`{}`)}},
		},
		{
			name:   "WrongSpecFieldType",
			json:   `{"operators": [{"type": "remove", "name": "r", "enabled": true, "spec": {"field": {"name": 1}}}]}`,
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

func TestOperatorMarshalJSON(t *testing.T) {
	testCases := []struct {
		name     string
		operator OperatorEnvelope
		want     string
	}{
		{
			name:     "Remove",
			operator: OperatorEnvelope{Type: OperatorTypeRemove, Name: "drop", Enabled: new(true), Spec: RemoveSpec{Field: attributeField("password")}},
			want:     `{"type": "remove", "name": "drop", "enabled": true, "spec": {"field": {"name": "password", "fieldContext": "attribute", "fieldDataType": "", "signal": ""}}}`,
		},
		{
			name:     "Disabled",
			operator: OperatorEnvelope{Type: OperatorTypeRemove, Name: "drop-token", Enabled: new(false), Spec: RemoveSpec{Field: attributeField("token")}},
			want:     `{"type": "remove", "name": "drop-token", "enabled": false, "spec": {"field": {"name": "token", "fieldContext": "attribute", "fieldDataType": "", "signal": ""}}}`,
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
