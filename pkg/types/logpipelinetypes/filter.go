package logpipelinetypes

import (
	baseplate "github.com/SigNoz/baseplate.go/expr"

	"github.com/SigNoz/signoz/pkg/errors"
)

// validateFilter rejects keys with a / and CONTAINS of a number, which the
// collector accepts through options baseplate has not released yet.
func validateFilter(filter string) error {
	if _, err := baseplate.Compile(filter, baseplate.TypedDynamic()); err != nil {
		return errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "filter: %s", err.Error())
	}

	return nil
}
