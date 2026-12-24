package logpipelinetypes

import (
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

var OperatorTypeRemove = OperatorType{valuer.NewString("remove")}

type RemoveSpec struct {
	Field telemetrytypes.TelemetryFieldKey `json:"field" required:"true" description:"The field to remove."`
}

func (spec RemoveSpec) Validate() error {
	return validateField("field", spec.Field)
}

type operatorRemove struct {
	Type    string     `json:"type" required:"true" enum:"remove" description:"The kind of operator."`
	Name    string     `json:"name" required:"true" description:"The name of the operator, unique within the pipeline."`
	Enabled bool       `json:"enabled" required:"true" description:"Only an enabled operator runs; a disabled one is saved but skipped."`
	Spec    RemoveSpec `json:"spec" required:"true" description:"Removes a field."`
}

func (operatorRemove) operatorType() OperatorType {
	return OperatorTypeRemove
}

func (operatorRemove) schemaName() string {
	return "LogpipelinetypesOperatorRemove"
}

func (operatorRemove) newSpec() OperatorSpec {
	return &RemoveSpec{}
}
