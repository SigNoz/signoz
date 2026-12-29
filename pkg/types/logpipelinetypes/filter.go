package logpipelinetypes

import (
	baseplate "github.com/SigNoz/baseplate.go/expr"

	"github.com/SigNoz/signoz/pkg/errors"
)

// validateFilter compiles filter as the collector does.
func validateFilter(filter string) error {
	// Has to match the env the collector compiles filters with.
	env := baseplate.TypedDynamic().FlatKeys("resource", "attribute").CaseInsensitiveContains().ParseNumbers().UncomparableAsFalse()

	if _, err := baseplate.Compile(filter, env); err != nil {
		return errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "filter: %s", err.Error())
	}

	return nil
}
