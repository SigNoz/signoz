package logpipelinetypes

import (
	"bytes"
	"encoding/json"
	"strings"

	"github.com/SigNoz/signoz/pkg/valuer"
	"github.com/swaggest/jsonschema-go"
)

var (
	OperatorKindGrokParser     = OperatorKind{valuer.NewString("grok_parser")}
	OperatorKindRegexParser    = OperatorKind{valuer.NewString("regex_parser")}
	OperatorKindJSONParser     = OperatorKind{valuer.NewString("json_parser")}
	OperatorKindTraceParser    = OperatorKind{valuer.NewString("trace_parser")}
	OperatorKindTimeParser     = OperatorKind{valuer.NewString("time_parser")}
	OperatorKindSeverityParser = OperatorKind{valuer.NewString("severity_parser")}
	OperatorKindAdd            = OperatorKind{valuer.NewString("add")}
	OperatorKindRemove         = OperatorKind{valuer.NewString("remove")}
	OperatorKindMove           = OperatorKind{valuer.NewString("move")}
	OperatorKindCopy           = OperatorKind{valuer.NewString("copy")}
	OperatorKindRetain         = OperatorKind{valuer.NewString("retain")}
)

type OperatorKind struct {
	valuer.String
}

type LogPipelineOperator struct {
	Name    string           `json:"name" required:"true" description:"The name of the operator, unique within the pipeline."`
	Enabled *bool            `json:"enabled" required:"true" nullable:"false" description:"Only an enabled operator runs; a disabled one is saved but skipped."`
	Config  OperatorEnvelope `json:"config" required:"true" description:"What the operator does."`
}

type OperatorEnvelope struct {
	Kind OperatorKind `json:"kind" required:"true" description:"The kind of operator. It decides the shape of spec."`
	Spec any          `json:"spec" required:"true" nullable:"false" description:"The settings of the operator. Its fields depend on kind."`
}

func (OperatorEnvelope) JSONSchemaOneOf() []any {
	oneOf := make([]any, len(registeredOperators))
	for i, operator := range registeredOperators {
		oneOf[i] = operator
	}

	return oneOf
}

// PrepareJSONSchema marks the envelope for signoz.attachDiscriminators, which turns it
// into an OpenAPI discriminator on kind.
func (OperatorEnvelope) PrepareJSONSchema(schema *jsonschema.Schema) error {
	mapping := make(map[string]string, len(registeredOperators))
	for _, operator := range registeredOperators {
		mapping[operator.operatorKind().StringValue()] = "#/components/schemas/" + operator.schemaName()
	}

	if schema.ExtraProperties == nil {
		schema.ExtraProperties = map[string]any{}
	}
	schema.ExtraProperties["x-signoz-discriminator"] = map[string]any{
		"propertyName": "kind",
		"mapping":      mapping,
	}

	return nil
}

func (envelope *OperatorEnvelope) UnmarshalJSON(data []byte) error {
	var raw struct {
		Kind OperatorKind    `json:"kind"`
		Spec json.RawMessage `json:"spec"`
	}
	if err := json.Unmarshal(data, &raw); err != nil {
		return err
	}

	*envelope = OperatorEnvelope{Kind: raw.Kind}

	if raw.Kind.IsZero() || isJSONNull(raw.Spec) {
		return nil
	}

	operator, ok := lookupOperator(raw.Kind)
	if !ok {
		// validate reports the unknown kind with the operator's index.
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

func (operator LogPipelineOperator) validate(idx int) error {
	if operator.Name == "" {
		return newInvalidInputf("spec.operators[%d].name: is required", idx)
	}
	if operator.Enabled == nil {
		return newInvalidInputf("spec.operators[%d].enabled: is required", idx)
	}
	if err := operator.Config.validate(); err != nil {
		return newInvalidInputf("spec.operators[%d].config.%s", idx, err.Error())
	}

	return nil
}

func (envelope OperatorEnvelope) validate() error {
	if envelope.Kind.IsZero() {
		return newInvalidInputf("kind: is required")
	}
	if envelope.Spec == nil {
		return newInvalidInputf("spec: is required")
	}

	if _, ok := lookupOperator(envelope.Kind); !ok {
		kinds := make([]string, len(registeredOperators))
		for i, operator := range registeredOperators {
			kinds[i] = operator.operatorKind().StringValue()
		}
		return newInvalidInputf("kind: %q is not an operator kind; use one of %s", envelope.Kind.StringValue(), strings.Join(kinds, ", "))
	}

	spec, ok := envelope.Spec.(OperatorSpec)
	if !ok {
		return newInvalidInputf("spec: is not a %s spec", envelope.Kind.StringValue())
	}
	if err := spec.Validate(); err != nil {
		return newInvalidInputf("spec.%s", err.Error())
	}

	return nil
}

func isJSONNull(raw json.RawMessage) bool {
	trimmed := bytes.TrimSpace(raw)
	return len(trimmed) == 0 || bytes.Equal(trimmed, []byte("null"))
}
