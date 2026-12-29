package logpipelinetypes

import (
	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
)

type CopySpec struct {
	From telemetrytypes.TelemetryFieldKey `json:"from" required:"true" description:"The field to copy."`
	To   telemetrytypes.TelemetryFieldKey `json:"to" required:"true" description:"The field to copy it to."`
}

func (spec CopySpec) Validate() error {
	if err := validateField("from", spec.From); err != nil {
		return err
	}

	return validateField("to", spec.To)
}

func (spec CopySpec) Compile(id string, _ CompileContext) ([]StanzaOperator, error) {
	from := stanzaField(spec.From)
	check, err := notNilCheck(from)
	if err != nil {
		return nil, errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "from: %s", err.Error())
	}

	return []StanzaOperator{&StanzaFromTo{StanzaBase: StanzaBase{Type: "copy", ID: id, If: check}, From: from, To: stanzaField(spec.To)}}, nil
}

type operatorCopy struct {
	Kind string   `json:"kind" required:"true" enum:"copy" description:"The kind of operator."`
	Spec CopySpec `json:"spec" required:"true" description:"Copies a field to another field, replacing its value."`
}

func (operatorCopy) operatorKind() OperatorKind {
	return OperatorKindCopy
}

func (operatorCopy) schemaName() string {
	return "LogpipelinetypesOperatorCopy"
}

func (operatorCopy) newSpec() OperatorSpec {
	return &CopySpec{}
}
