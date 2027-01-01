package logpipelinetypes

import (
	signozstanzahelper "github.com/SigNoz/signoz-otel-collector/processor/signozlogspipelineprocessor/stanza/operator/helper"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
)

type CopySpec struct {
	From telemetrytypes.TelemetryFieldKey `json:"from" required:"true" description:"The field to copy."`
	To   telemetrytypes.TelemetryFieldKey `json:"to" required:"true" description:"The field to copy it to."`
}

type CopyStanza struct {
	StanzaBase `yaml:",inline"`
	From       string `yaml:"from,omitempty"`
	To         string `yaml:"to,omitempty"`
}

func (spec CopySpec) Validate() error {
	if err := validateField("from", spec.From); err != nil {
		return err
	}

	return validateField("to", spec.To)
}

func (spec CopySpec) ToStanzaOperator(id string) ([]StanzaOperator, error) {
	return []StanzaOperator{&CopyStanza{StanzaBase: StanzaBase{Type: "copy", ID: id, OnError: signozstanzahelper.SendOnErrorQuiet}, From: spec.From.ToStanzaField(), To: spec.To.ToStanzaField()}}, nil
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
