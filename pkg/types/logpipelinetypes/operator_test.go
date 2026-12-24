package logpipelinetypes

import (
	"encoding/json"
	"testing"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/SigNoz/signoz/pkg/valuer"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

type foreignSpec struct{}

func (foreignSpec) OperatorType() OperatorType { return OperatorType{valuer.NewString("foreign")} }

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
			errMsg: "spec.operators[1].spec.feild: is not a field of remove",
		},
		{
			name:   "WrongSpecFieldType",
			json:   `{"operators": [{"type": "remove", "name": "r", "enabled": true, "spec": {"field": {"name": 1}}}]}`,
			errMsg: "spec.operators[0].spec.field.name: must be a string",
		},
		{
			name:   "UnknownEnvelopeField",
			json:   `{"operators": [{"type": "remove", "name": "a", "enabled": true, "spec": {"field": {"name": "a", "fieldContext": "attribute"}}, "id": "x"}]}`,
			errMsg: "spec.operators[0].id: is not a field of an operator",
		},
		{
			name:   "UnknownSpecLevelField",
			json:   `{"operators": [], "processors": []}`,
			errMsg: "spec.processors: is not a field of a pipeline spec",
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
				assert.NotContains(t, err.Error(), "unknown field")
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
