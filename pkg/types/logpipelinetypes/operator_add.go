package logpipelinetypes

import (
	"github.com/expr-lang/expr/parser"

	signozstanzahelper "github.com/SigNoz/signoz-otel-collector/processor/signozlogspipelineprocessor/stanza/operator/helper"
	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
)

type AddSpec struct {
	Field telemetrytypes.TelemetryFieldKey `json:"field" required:"true" description:"The field to set."`
	Value string                           `json:"value" required:"true" description:"The value to set, or empty when expr is set."`
	Expr  string                           `json:"expr" required:"true" description:"An expression whose result is set, like attributes.bytes * 8, or empty when value is set."`
}

func (spec AddSpec) Validate() error {
	if err := validateField("field", spec.Field); err != nil {
		return err
	}
	if (spec.Value == "") == (spec.Expr == "") {
		return errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "value: exactly one of value and expr must be set")
	}
	if spec.Expr != "" {
		if _, err := parser.Parse(spec.Expr); err != nil {
			return errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "expr: is not a valid expression: %s", err.Error())
		}
	}

	return nil
}

func (spec AddSpec) Compile(id string, _ CompileContext) ([]StanzaOperator, error) {
	value := spec.Value
	if spec.Expr != "" {
		value = "EXPR(" + spec.Expr + ")"
	}

	return []StanzaOperator{&StanzaAdd{StanzaBase: StanzaBase{Type: "add", ID: id, OnError: signozstanzahelper.SendOnErrorQuiet}, Field: stanzaField(spec.Field), Value: value}}, nil
}

type StanzaAdd struct {
	StanzaBase `yaml:",inline"`
	Field      string `yaml:"field,omitempty"`
	Value      string `yaml:"value,omitempty"`
}

type operatorAdd struct {
	Kind string  `json:"kind" required:"true" enum:"add" description:"The kind of operator."`
	Spec AddSpec `json:"spec" required:"true" description:"Sets a field to a value or to the result of an expression."`
}

func (operatorAdd) operatorKind() OperatorKind {
	return OperatorKindAdd
}

func (operatorAdd) schemaName() string {
	return "LogpipelinetypesOperatorAdd"
}

func (operatorAdd) newSpec() OperatorSpec {
	return &AddSpec{}
}
