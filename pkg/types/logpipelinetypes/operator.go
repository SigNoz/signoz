package logpipelinetypes

import (
	"bytes"
	"encoding/json"
	"fmt"
	"strings"

	"github.com/SigNoz/signoz/pkg/valuer"
	"github.com/swaggest/jsonschema-go"
)

// signozDiscriminatorKey is promoted to an OpenAPI discriminator by signoz.attachDiscriminators.
const signozDiscriminatorKey = "x-signoz-discriminator"

type OperatorType struct {
	valuer.String
}

type Operator struct {
	Type    OperatorType `json:"type" required:"true" description:"The kind of operator. It decides the shape of spec."`
	Name    string       `json:"name" required:"true" description:"The name of the operator, unique within the pipeline."`
	Enabled *bool        `json:"enabled" required:"true" nullable:"false" description:"Only an enabled operator runs; a disabled one is saved but skipped."`
	Spec    any          `json:"spec" required:"true" nullable:"false" description:"The settings of the operator. Its fields depend on type."`
}

type OperatorVariant[S OperatorSpec] struct {
	Type    string `json:"type" required:"true" description:"The kind of operator."`
	Name    string `json:"name" required:"true" description:"The name of the operator, unique within the pipeline."`
	Enabled bool   `json:"enabled" required:"true" description:"Only an enabled operator runs; a disabled one is saved but skipped."`
	Spec    S      `json:"spec" required:"true" description:"The settings of the operator."`
}

func (Operator) JSONSchemaOneOf() []any {
	oneOf := make([]any, len(operatorDefinitions))
	for i, definition := range operatorDefinitions {
		oneOf[i] = definition.jsonSchemaVariant()
	}

	return oneOf
}

func (Operator) PrepareJSONSchema(schema *jsonschema.Schema) error {
	mapping := make(map[string]string, len(operatorDefinitions))
	for _, definition := range operatorDefinitions {
		mapping[definition.Type().StringValue()] = definition.jsonSchemaRef()
	}

	if schema.ExtraProperties == nil {
		schema.ExtraProperties = map[string]any{}
	}
	schema.ExtraProperties[signozDiscriminatorKey] = map[string]any{
		"propertyName": "type",
		"mapping":      mapping,
	}

	return nil
}

func (variant OperatorVariant[S]) PrepareJSONSchema(schema *jsonschema.Schema) error {
	typeProperty, ok := schema.Properties["type"]
	if !ok || typeProperty.TypeObject == nil {
		return newInvalidInputf("operator variant schema has no type property")
	}

	typeProperty.TypeObject.WithEnum(variant.Type)
	schema.Properties["type"] = typeProperty

	return nil
}

// UnmarshalJSON decodes each operator's spec into the struct its type registers, so a
// decode error carries the operator's index in its path.
func (spec *LogPipelineSpec) UnmarshalJSON(data []byte) error {
	var raw struct {
		Operators []json.RawMessage `json:"operators"`
	}
	if field := decodeStrict(data, &raw, "a pipeline spec"); field != nil {
		return newFieldErrorsError([]FieldError{field.withPrefix("spec")})
	}

	var operators []Operator
	if raw.Operators != nil {
		operators = make([]Operator, len(raw.Operators))
	}
	for idx, rawOperator := range raw.Operators {
		if err := operators[idx].decode(rawOperator, fmt.Sprintf("spec.operators[%d]", idx)); err != nil {
			return err
		}
	}

	spec.Operators = operators

	return nil
}

func (operator *Operator) decode(data []byte, path string) error {
	var raw struct {
		Type    OperatorType    `json:"type"`
		Name    string          `json:"name"`
		Enabled *bool           `json:"enabled"`
		Spec    json.RawMessage `json:"spec"`
	}
	if field := decodeStrict(data, &raw, "an operator"); field != nil {
		return newFieldErrorsError([]FieldError{field.withPrefix(path)})
	}

	operator.Type = raw.Type
	operator.Name = raw.Name
	operator.Enabled = raw.Enabled

	if raw.Type.IsZero() || isJSONNull(raw.Spec) {
		return nil
	}

	definition, ok := lookupDefinition(raw.Type)
	if !ok {
		return newUnknownOperatorTypeError(path, raw.Type)
	}

	spec, field := definition.decode(raw.Spec)
	if field != nil {
		return newFieldErrorsError([]FieldError{field.withPrefix(path + ".spec")})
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

	definition, ok := lookupDefinition(operator.Type)
	if !ok {
		return newUnknownOperatorTypeError(fmt.Sprintf("spec.operators[%d]", idx), operator.Type)
	}
	if !definition.owns(operator.Spec) {
		return newInvalidInputf("spec.operators[%d].spec: is not a %s spec", idx, operator.Type.StringValue())
	}

	return nil
}

func newUnknownOperatorTypeError(path string, operatorType OperatorType) error {
	types := make([]string, len(operatorDefinitions))
	for i, definition := range operatorDefinitions {
		types[i] = definition.Type().StringValue()
	}

	return newInvalidInputf("%s.type: %q is not an operator type; use one of %s", path, operatorType.StringValue(), strings.Join(types, ", "))
}

func isJSONNull(raw json.RawMessage) bool {
	trimmed := bytes.TrimSpace(raw)
	return len(trimmed) == 0 || bytes.Equal(trimmed, []byte("null"))
}
