package logpipelinetypes

import (
	"encoding/json"
	"testing"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

type foreignSpec struct{}

func (foreignSpec) Validate() []FieldError { return nil }

func attributeField(name string) telemetrytypes.TelemetryFieldKey {
	return telemetrytypes.TelemetryFieldKey{Name: name, FieldContext: telemetrytypes.FieldContextAttribute}
}

func TestLogPipelineSpecUnmarshalJSON(t *testing.T) {
	testCases := []struct {
		name   string
		json   string
		want   []Operator
		errMsg string
	}{
		{
			name: "TypedSpec",
			json: `{"operators": [{"type": "remove", "name": "drop", "enabled": true, "spec": {"field": {"name": "password", "fieldContext": "attribute"}}}]}`,
			want: []Operator{{Type: OperatorTypeRemove, Name: "drop", Enabled: new(true), Spec: RemoveSpec{Field: attributeField("password")}}},
		},
		{
			name: "NoOperators",
			json: `{"operators": []}`,
			want: []Operator{},
		},
		{
			name: "MissingSpec_LeftForValidate",
			json: `{"operators": [{"type": "remove", "name": "drop", "enabled": true}]}`,
			want: []Operator{{Type: OperatorTypeRemove, Name: "drop", Enabled: new(true)}},
		},
		{
			name: "MissingType_LeftForValidate",
			json: `{"operators": [{"name": "drop", "enabled": false, "spec": {}}]}`,
			want: []Operator{{Name: "drop", Enabled: new(false)}},
		},
		{
			name:   "UnknownType",
			json:   `{"operators": [{"type": "csv_parser", "name": "csv", "enabled": true, "spec": {}}]}`,
			errMsg: `spec.operators[0].type: "csv_parser" is not an operator type`,
		},
		{
			name:   "UnknownSpecField_PathHasIndex",
			json:   `{"operators": [{"type": "remove", "name": "a", "enabled": true, "spec": {"field": {"name": "a", "fieldContext": "attribute"}}}, {"type": "remove", "name": "b", "enabled": true, "spec": {"feild": {"name": "b", "fieldContext": "attribute"}}}]}`,
			errMsg: `unknown field "feild" in spec.operators[1].spec`,
		},
		{
			name:   "WrongSpecFieldType",
			json:   `{"operators": [{"type": "remove", "name": "r", "enabled": true, "spec": {"field": {"name": 1}}}]}`,
			errMsg: "request body contains invalid field value",
		},
		{
			name:   "UnknownEnvelopeField",
			json:   `{"operators": [{"type": "remove", "name": "a", "enabled": true, "spec": {"field": {"name": "a", "fieldContext": "attribute"}}, "id": "x"}]}`,
			errMsg: `unknown field "id" in spec.operators[0]`,
		},
		{
			name:   "UnknownSpecLevelField",
			json:   `{"operators": [], "processors": []}`,
			errMsg: `unknown field "processors" in spec`,
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			var spec LogPipelineSpec
			err := json.Unmarshal([]byte(testCase.json), &spec)
			if testCase.errMsg != "" {
				require.Error(t, err)
				assert.True(t, errors.Ast(err, errors.TypeInvalidInput))
				assert.ErrorContains(t, err, testCase.errMsg)
				return
			}

			require.NoError(t, err)
			assert.Equal(t, testCase.want, spec.Operators)
		})
	}
}

func TestLogPipelineSpecValidate_OperatorSpecErrors(t *testing.T) {
	spec := LogPipelineSpec{Operators: []Operator{
		{Type: OperatorTypeRemove, Name: "ok", Enabled: new(true), Spec: RemoveSpec{Field: attributeField("a")}},
		{Type: OperatorTypeRemove, Name: "bad-root", Enabled: new(true), Spec: RemoveSpec{Field: telemetrytypes.TelemetryFieldKey{Name: "message"}}},
		{Type: OperatorTypeRemove, Name: "no-field", Enabled: new(false), Spec: RemoveSpec{}},
	}}

	err := spec.Validate()
	require.Error(t, err)
	assert.True(t, errors.Ast(err, errors.TypeInvalidInput))
	assert.ErrorContains(t, err, "spec.operators[1].spec.field.fieldContext: must be resource, attribute or body")

	additionals := errors.AsJSON(err).Errors
	require.Len(t, additionals, 2)
	assert.Equal(t, "spec.operators[2].spec.field.name: is required", additionals[0].Message)
}

func TestLogPipelineSpecValidate_SpecTypeMismatch(t *testing.T) {
	spec := LogPipelineSpec{Operators: []Operator{
		{Type: OperatorTypeRemove, Name: "mismatch", Enabled: new(true), Spec: foreignSpec{}},
	}}

	assert.ErrorContains(t, spec.Validate(), "spec.operators[0].spec: is not a remove spec")
}

func TestOperatorMarshalJSON(t *testing.T) {
	operator := Operator{Type: OperatorTypeRemove, Name: "drop", Enabled: new(true), Spec: RemoveSpec{Field: attributeField("password")}}

	raw, err := json.Marshal(operator)
	require.NoError(t, err)
	assert.JSONEq(t, `{"type": "remove", "name": "drop", "enabled": true, "spec": {"field": {"name": "password", "fieldContext": "attribute", "fieldDataType": "", "signal": ""}}}`, string(raw))
}
