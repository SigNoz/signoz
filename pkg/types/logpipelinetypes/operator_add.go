package logpipelinetypes

import (
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/SigNoz/signoz/pkg/valuer"
	"github.com/expr-lang/expr/parser"
)

var OperatorKindAdd = OperatorKind{valuer.NewString("add")}

type AddSpec struct {
	Field telemetrytypes.TelemetryFieldKey `json:"field" required:"true" description:"The field to set."`
	Value string                           `json:"value" description:"The value to set. Exactly one of value and expr is set."`
	Expr  string                           `json:"expr" description:"An expression whose result is set, like attributes.bytes * 8. Exactly one of value and expr is set."`
}

func (spec AddSpec) Validate() error {
	if err := validateField("field", spec.Field); err != nil {
		return err
	}
	if (spec.Value == "") == (spec.Expr == "") {
		return newInvalidInputf("value: exactly one of value and expr must be set")
	}
	if spec.Expr != "" {
		if _, err := parser.Parse(spec.Expr); err != nil {
			return newInvalidInputf("expr: is not a valid expression: %s", err.Error())
		}
	}

	return nil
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
