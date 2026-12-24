package logpipelinetypes

import (
	"slices"
	"strings"

	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
)

// operatorFieldContexts are the contexts the collector's pipeline operators can address.
var operatorFieldContexts = []telemetrytypes.FieldContext{
	telemetrytypes.FieldContextResource,
	telemetrytypes.FieldContextAttribute,
	telemetrytypes.FieldContextBody,
}

// validateField checks a field an operator reads or writes. Its data type is not
// checked: operators move values without converting them.
func validateField(path string, field telemetrytypes.TelemetryFieldKey) []FieldError {
	var errs []FieldError
	if strings.TrimSpace(field.Name) == "" {
		errs = append(errs, FieldError{Path: path + ".name", Message: "is required"})
	}
	if !slices.Contains(operatorFieldContexts, field.FieldContext) {
		errs = append(errs, FieldError{Path: path + ".fieldContext", Message: "must be resource, attribute or body"})
	}
	if field.Signal != telemetrytypes.SignalUnspecified && field.Signal != telemetrytypes.SignalLogs {
		errs = append(errs, FieldError{Path: path + ".signal", Message: "must be logs"})
	}

	return errs
}
