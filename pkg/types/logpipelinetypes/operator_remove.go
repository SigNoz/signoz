package logpipelinetypes

import "github.com/SigNoz/signoz/pkg/valuer"

var (
	OperatorTypeRemove = OperatorType{valuer.NewString("remove")}
	removeDefinition   = newDefinition(OperatorTypeRemove, "Remove", "Removes a field.", CategoryTransform, func() RemoveSpec {
		return RemoveSpec{}
	})
)

type RemoveSpec struct {
	Field FieldPath `json:"field" required:"true" description:"The field to remove."`
}

func (spec RemoveSpec) Validate() []FieldError {
	var errs fieldErrors
	errs.add("field", spec.Field.Validate())

	return errs
}
