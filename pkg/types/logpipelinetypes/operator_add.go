package logpipelinetypes

import (
	"github.com/expr-lang/expr/parser"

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
	operator := &StanzaAdd{StanzaBase: StanzaBase{Type: "add", ID: id}, Field: stanzaField(spec.Field), Value: spec.Value}
	if spec.Expr == "" {
		return []StanzaOperator{operator}, nil
	}

	check, err := referencedFieldsNotNilCheck(spec.Expr)
	if err != nil {
		return nil, errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "expr: %s", err.Error())
	}
	operator.Value = "EXPR(" + spec.Expr + ")"
	operator.If = check

	return []StanzaOperator{operator}, nil
}

type StanzaAdd struct {
	StanzaBase `yaml:",inline"`
	If         string `yaml:"if,omitempty"`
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
