package logpipelinetypes

import (
	"fmt"

	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

var OperatorKindRetain = OperatorKind{valuer.NewString("retain")}

type RetainSpec struct {
	Fields []telemetrytypes.TelemetryFieldKey `json:"fields" required:"true" nullable:"false" description:"The fields to keep."`
}

func (spec RetainSpec) Validate() error {
	if len(spec.Fields) == 0 {
		return newInvalidInputf("fields: is required")
	}
	for idx, field := range spec.Fields {
		if err := validateField(fmt.Sprintf("fields[%d]", idx), field); err != nil {
			return err
		}
	}

	return nil
}

type operatorRetain struct {
	Kind string     `json:"kind" required:"true" enum:"retain" description:"The kind of operator."`
	Spec RetainSpec `json:"spec" required:"true" description:"Keeps only the listed attributes and resource fields and removes the rest."`
}

func (operatorRetain) operatorKind() OperatorKind {
	return OperatorKindRetain
}

func (operatorRetain) schemaName() string {
	return "LogpipelinetypesOperatorRetain"
}

func (operatorRetain) newSpec() OperatorSpec {
	return &RetainSpec{}
}
