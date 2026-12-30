package logpipelinetypes

import (
	signozstanzahelper "github.com/SigNoz/signoz-otel-collector/processor/signozlogspipelineprocessor/stanza/operator/helper"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
)

type MoveSpec struct {
	From telemetrytypes.TelemetryFieldKey `json:"from" required:"true" description:"The field to move."`
	To   telemetrytypes.TelemetryFieldKey `json:"to" required:"true" description:"The field to move it to."`
}

type MoveStanza struct {
	StanzaBase `yaml:",inline"`
	From       string `yaml:"from,omitempty"`
	To         string `yaml:"to,omitempty"`
}

func (spec MoveSpec) Validate() error {
	if err := validateField("from", spec.From); err != nil {
		return err
	}

	return validateField("to", spec.To)
}

func (spec MoveSpec) ToStanzaOperator(id string) ([]StanzaOperator, error) {
	return []StanzaOperator{&MoveStanza{StanzaBase: StanzaBase{Type: "move", ID: id, OnError: signozstanzahelper.SendOnErrorQuiet}, From: spec.From.ToStanzaField(), To: spec.To.ToStanzaField()}}, nil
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
