package logpipelinetypes

import (
	"github.com/SigNoz/signoz/pkg/errors"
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

func (spec MoveSpec) Compile(id string, _ CompileContext) ([]StanzaOperator, error) {
	from := stanzaField(spec.From)
	check, err := notNilCheck(from)
	if err != nil {
		return nil, errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "from: %s", err.Error())
	}

	return []StanzaOperator{&StanzaFromTo{StanzaBase: StanzaBase{Type: "move", ID: id, If: check}, From: from, To: stanzaField(spec.To)}}, nil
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
