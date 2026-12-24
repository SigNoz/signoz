package logpipelinetypes

import (
	"bytes"
	"encoding/json"
	"maps"
	"slices"
	"strings"

	"github.com/SigNoz/signoz/pkg/valuer"
	"github.com/swaggest/jsonschema-go"
)

var operatorSpecs = map[OperatorType]func(data []byte) (OperatorSpec, error){
	OperatorTypeRemove: decodeOperatorSpec[RemoveSpec],
}

type OperatorType struct {
	valuer.String
}

type OperatorSpec interface {
	Validate() error
}

type Operator struct {
	Type    OperatorType `json:"type" required:"true" description:"The kind of operator. It decides the shape of spec."`
	Name    string       `json:"name" required:"true" description:"The name of the operator, unique within the pipeline."`
	Enabled *bool        `json:"enabled" required:"true" nullable:"false" description:"Only an enabled operator runs; a disabled one is saved but skipped."`
	Spec    any          `json:"spec" required:"true" nullable:"false" description:"The settings of the operator. Its fields depend on type."`
}

func (Operator) JSONSchemaOneOf() []any {
	return []any{operatorRemove{}}
}

// PrepareJSONSchema marks the envelope for signoz.attachDiscriminators, which turns it
// into an OpenAPI discriminator on type.
func (Operator) PrepareJSONSchema(schema *jsonschema.Schema) error {
	if schema.ExtraProperties == nil {
		schema.ExtraProperties = map[string]any{}
	}
	schema.ExtraProperties["x-signoz-discriminator"] = map[string]any{
		"propertyName": "type",
		"mapping": map[string]string{
			OperatorTypeRemove.StringValue(): "#/components/schemas/LogpipelinetypesOperatorRemove",
		},
	}

	return nil
}

func (operator *Operator) UnmarshalJSON(data []byte) error {
	var raw struct {
		Type    OperatorType    `json:"type"`
		Name    string          `json:"name"`
		Enabled *bool           `json:"enabled"`
		Spec    json.RawMessage `json:"spec"`
	}
	if err := json.Unmarshal(data, &raw); err != nil {
		return err
	}

	operator.Type = raw.Type
	operator.Name = raw.Name
	operator.Enabled = raw.Enabled

	if raw.Type.IsZero() || isJSONNull(raw.Spec) {
		return nil
	}

	decode, ok := operatorSpecs[raw.Type]
	if !ok {
		// validate reports the unknown type with the operator's index.
		operator.Spec = raw.Spec
		return nil
	}

	spec, err := decode(raw.Spec)
	if err != nil {
		return err
	}
	operator.Spec = spec

	return nil
}

func (operator Operator) validate(idx int) error {
	if operator.Type.IsZero() {
		return newInvalidInputf("spec.operators[%d].type: is required", idx)
	}
	if operator.Name == "" {
		return newInvalidInputf("spec.operators[%d].name: is required", idx)
	}
	if operator.Enabled == nil {
		return newInvalidInputf("spec.operators[%d].enabled: is required", idx)
	}
	if operator.Spec == nil {
		return newInvalidInputf("spec.operators[%d].spec: is required", idx)
	}

	if _, ok := operatorSpecs[operator.Type]; !ok {
		types := make([]string, 0, len(operatorSpecs))
		for _, operatorType := range slices.SortedFunc(maps.Keys(operatorSpecs), compareOperatorTypes) {
			types = append(types, operatorType.StringValue())
		}
		return newInvalidInputf("spec.operators[%d].type: %q is not an operator type; use one of %s", idx, operator.Type.StringValue(), strings.Join(types, ", "))
	}

	spec, ok := operator.Spec.(OperatorSpec)
	if !ok {
		return newInvalidInputf("spec.operators[%d].spec: is not a %s spec", idx, operator.Type.StringValue())
	}
	if err := spec.Validate(); err != nil {
		return newInvalidInputf("spec.operators[%d].spec.%s", idx, err.Error())
	}

	return nil
}

func decodeOperatorSpec[S OperatorSpec](data []byte) (OperatorSpec, error) {
	var spec S
	if err := json.Unmarshal(data, &spec); err != nil {
		return nil, err
	}

	return spec, nil
}

func compareOperatorTypes(a, b OperatorType) int {
	return strings.Compare(a.StringValue(), b.StringValue())
}

func isJSONNull(raw json.RawMessage) bool {
	trimmed := bytes.TrimSpace(raw)
	return len(trimmed) == 0 || bytes.Equal(trimmed, []byte("null"))
}
