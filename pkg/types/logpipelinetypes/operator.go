package logpipelinetypes

import (
	"bytes"
	"encoding/json"
	"slices"
	"strings"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/SigNoz/signoz/pkg/valuer"
	"github.com/swaggest/jsonschema-go"
)

var (
	OperatorKindGrok     = OperatorKind{valuer.NewString("grok")}
	OperatorKindRegex    = OperatorKind{valuer.NewString("regex")}
	OperatorKindJSON     = OperatorKind{valuer.NewString("json")}
	OperatorKindTrace    = OperatorKind{valuer.NewString("trace")}
	OperatorKindTime     = OperatorKind{valuer.NewString("time")}
	OperatorKindSeverity = OperatorKind{valuer.NewString("severity")}
	OperatorKindAdd      = OperatorKind{valuer.NewString("add")}
	OperatorKindRemove   = OperatorKind{valuer.NewString("remove")}
	OperatorKindMove     = OperatorKind{valuer.NewString("move")}
	OperatorKindCopy     = OperatorKind{valuer.NewString("copy")}
)

// operatorFieldContexts are the contexts the collector's pipeline operators can address.
var operatorFieldContexts = []telemetrytypes.FieldContext{
	telemetrytypes.FieldContextResource,
	telemetrytypes.FieldContextAttribute,
	telemetrytypes.FieldContextBody,
}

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
		return errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "spec.operators[%d].name: is required", idx)
	}
	if operator.Enabled == nil {
		return errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "spec.operators[%d].enabled: is required", idx)
	}
	if err := operator.Config.validate(); err != nil {
		return errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "spec.operators[%d].config.%s", idx, err.Error())
	}

	return nil
}

func (envelope OperatorEnvelope) validate() error {
	if envelope.Kind.IsZero() {
		return errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "kind: is required")
	}
	if envelope.Spec == nil {
		return errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "spec: is required")
	}

	if _, ok := lookupOperator(envelope.Kind); !ok {
		kinds := make([]string, len(registeredOperators))
		for i, operator := range registeredOperators {
			kinds[i] = operator.operatorKind().StringValue()
		}

		return errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "kind: %q is not an operator kind; use one of %s", envelope.Kind.StringValue(), strings.Join(kinds, ", "))
	}

	spec, ok := envelope.Spec.(OperatorSpec)
	if !ok {
		return errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "spec: is not a %s spec", envelope.Kind.StringValue())
	}
	if err := spec.Validate(); err != nil {
		return errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "spec.%s", err.Error())
	}

	return nil
}

// validateField checks a field an operator reads or writes. Its data type is not
// checked: operators move values without converting them.
func validateField(path string, field telemetrytypes.TelemetryFieldKey) error {
	if strings.TrimSpace(field.Name) == "" {
		return errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "%s.name: is required", path)
	}

	return validateFieldOrContext(path, field)
}

// validateFieldOrContext is validateField for a parser's source or target, where a
// field without a name means its whole context, like the whole body.
func validateFieldOrContext(path string, field telemetrytypes.TelemetryFieldKey) error {
	if !slices.Contains(operatorFieldContexts, field.FieldContext) {
		return errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "%s.fieldContext: must be resource, attribute or body", path)
	}
	if field.Signal != telemetrytypes.SignalUnspecified && field.Signal != telemetrytypes.SignalLogs {
		return errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "%s.signal: must be logs", path)
	}

	return nil
}

func isJSONNull(raw json.RawMessage) bool {
	trimmed := bytes.TrimSpace(raw)
	return len(trimmed) == 0 || bytes.Equal(trimmed, []byte("null"))
}
