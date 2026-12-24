package logpipelinetypes

import (
	"bytes"
	"encoding/json"
	"strings"

	"github.com/SigNoz/signoz/pkg/valuer"
	"github.com/swaggest/jsonschema-go"
)

type OperatorType struct {
	valuer.String
}

type OperatorEnvelope struct {
	Type    OperatorType `json:"type" required:"true" description:"The kind of operator. It decides the shape of spec."`
	Name    string       `json:"name" required:"true" description:"The name of the operator, unique within the pipeline."`
	Enabled *bool        `json:"enabled" required:"true" nullable:"false" description:"Only an enabled operator runs; a disabled one is saved but skipped."`
	Spec    any          `json:"spec" required:"true" nullable:"false" description:"The settings of the operator. Its fields depend on type."`
}

func (OperatorEnvelope) JSONSchemaOneOf() []any {
	oneOf := make([]any, len(registeredOperators))
	for i, operator := range registeredOperators {
		oneOf[i] = operator
	}

	return oneOf
}

// PrepareJSONSchema marks the envelope for signoz.attachDiscriminators, which turns it
// into an OpenAPI discriminator on type.
func (OperatorEnvelope) PrepareJSONSchema(schema *jsonschema.Schema) error {
	mapping := make(map[string]string, len(registeredOperators))
	for _, operator := range registeredOperators {
		mapping[operator.operatorType().StringValue()] = "#/components/schemas/" + operator.schemaName()
	}

	if schema.ExtraProperties == nil {
		schema.ExtraProperties = map[string]any{}
	}
	schema.ExtraProperties["x-signoz-discriminator"] = map[string]any{
		"propertyName": "type",
		"mapping":      mapping,
	}

	return nil
}

func (envelope *OperatorEnvelope) UnmarshalJSON(data []byte) error {
	var raw struct {
		Type    OperatorType    `json:"type"`
		Name    string          `json:"name"`
		Enabled *bool           `json:"enabled"`
		Spec    json.RawMessage `json:"spec"`
	}
	if err := json.Unmarshal(data, &raw); err != nil {
		return err
	}

	envelope.Type = raw.Type
	envelope.Name = raw.Name
	envelope.Enabled = raw.Enabled

	if raw.Type.IsZero() || isJSONNull(raw.Spec) {
		return nil
	}

	operator, ok := lookupOperator(raw.Type)
	if !ok {
		// validate reports the unknown type with the operator's index.
		envelope.Spec = raw.Spec
		return nil
	}

	spec := operator.newSpec()
	if err := json.Unmarshal(raw.Spec, spec); err != nil {
		return err
	}
	envelope.Spec = spec

	return nil
}

func (envelope OperatorEnvelope) validate(idx int) error {
	if envelope.Type.IsZero() {
		return newInvalidInputf("spec.operators[%d].type: is required", idx)
	}
	if envelope.Name == "" {
		return newInvalidInputf("spec.operators[%d].name: is required", idx)
	}
	if envelope.Enabled == nil {
		return newInvalidInputf("spec.operators[%d].enabled: is required", idx)
	}
	if envelope.Spec == nil {
		return newInvalidInputf("spec.operators[%d].spec: is required", idx)
	}

	if _, ok := lookupOperator(envelope.Type); !ok {
		types := make([]string, len(registeredOperators))
		for i, operator := range registeredOperators {
			types[i] = operator.operatorType().StringValue()
		}
		return newInvalidInputf("spec.operators[%d].type: %q is not an operator type; use one of %s", idx, envelope.Type.StringValue(), strings.Join(types, ", "))
	}

	spec, ok := envelope.Spec.(OperatorSpec)
	if !ok {
		return newInvalidInputf("spec.operators[%d].spec: is not a %s spec", idx, envelope.Type.StringValue())
	}
	if err := spec.Validate(); err != nil {
		return newInvalidInputf("spec.operators[%d].spec.%s", idx, err.Error())
	}

	return nil
}

func isJSONNull(raw json.RawMessage) bool {
	trimmed := bytes.TrimSpace(raw)
	return len(trimmed) == 0 || bytes.Equal(trimmed, []byte("null"))
}
