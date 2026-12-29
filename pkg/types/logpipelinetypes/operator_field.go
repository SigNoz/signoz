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
func validateField(path string, field telemetrytypes.TelemetryFieldKey) error {
	if strings.TrimSpace(field.Name) == "" {
		return newInvalidInputf("%s.name: is required", path)
	}
	if !slices.Contains(operatorFieldContexts, field.FieldContext) {
		return newInvalidInputf("%s.fieldContext: must be resource, attribute or body", path)
	}
	if field.Signal != telemetrytypes.SignalUnspecified && field.Signal != telemetrytypes.SignalLogs {
		return newInvalidInputf("%s.signal: must be logs", path)
	}

	return nil
}
