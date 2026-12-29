package logpipelinetypes

import (
	signozstanzahelper "github.com/SigNoz/signoz-otel-collector/processor/signozlogspipelineprocessor/stanza/operator/helper"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
)

type RemoveSpec struct {
	Field telemetrytypes.TelemetryFieldKey `json:"field" required:"true" description:"The field to remove."`
}

func (spec RemoveSpec) Validate() error {
	return validateField("field", spec.Field)
}

func (spec RemoveSpec) Compile(id string, _ CompileContext) ([]StanzaOperator, error) {
	return []StanzaOperator{&StanzaRemove{StanzaBase: StanzaBase{Type: "remove", ID: id, OnError: signozstanzahelper.SendOnErrorQuiet}, Field: stanzaField(spec.Field)}}, nil
}

type StanzaRemove struct {
	StanzaBase `yaml:",inline"`
	Field      string `yaml:"field,omitempty"`
}

type operatorRemove struct {
	Kind string     `json:"kind" required:"true" enum:"remove" description:"The kind of operator."`
	Spec RemoveSpec `json:"spec" required:"true" description:"Removes a field."`
}

func (operatorRemove) operatorKind() OperatorKind {
	return OperatorKindRemove
}

func (operatorRemove) schemaName() string {
	return "LogpipelinetypesOperatorRemove"
}

func (operatorRemove) newSpec() OperatorSpec {
	return &RemoveSpec{}
}
