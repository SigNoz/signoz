package logpipelinetypes

import (
	"github.com/SigNoz/signoz/pkg/types/pipelinetypes"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
)

type MoveSpec struct {
	From telemetrytypes.TelemetryFieldKey `json:"from" required:"true" description:"The field to move."`
	To   telemetrytypes.TelemetryFieldKey `json:"to" required:"true" description:"The field to move it to."`
}

func (spec MoveSpec) Validate() error {
	if err := validateField("from", spec.From); err != nil {
		return err
	}

	return validateField("to", spec.To)
}

func (spec MoveSpec) Compile(id string, _ CompileContext) ([]pipelinetypes.PipelineOperator, error) {
	return compileFieldTransfer("move", id, spec.From, spec.To)
}

type operatorMove struct {
	Kind string   `json:"kind" required:"true" enum:"move" description:"The kind of operator."`
	Spec MoveSpec `json:"spec" required:"true" description:"Moves a field to another field, replacing its value."`
}

func (operatorMove) operatorKind() OperatorKind {
	return OperatorKindMove
}

func (operatorMove) schemaName() string {
	return "LogpipelinetypesOperatorMove"
}

func (operatorMove) newSpec() OperatorSpec {
	return &MoveSpec{}
}
