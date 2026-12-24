package logpipelinetypes

import (
	"testing"

	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/stretchr/testify/assert"
)

func TestValidateField(t *testing.T) {
	testCases := []struct {
		name   string
		field  telemetrytypes.TelemetryFieldKey
		errMsg string
	}{
		{name: "Attribute", field: telemetrytypes.TelemetryFieldKey{Name: "http.method", FieldContext: telemetrytypes.FieldContextAttribute}},
		{name: "Resource", field: telemetrytypes.TelemetryFieldKey{Name: "service.name", FieldContext: telemetrytypes.FieldContextResource}},
		{name: "BodyPath", field: telemetrytypes.TelemetryFieldKey{Name: "user.id", FieldContext: telemetrytypes.FieldContextBody}},
		{name: "LogsSignal", field: telemetrytypes.TelemetryFieldKey{Name: "level", FieldContext: telemetrytypes.FieldContextAttribute, Signal: telemetrytypes.SignalLogs}},
		{name: "DataTypeIgnored", field: telemetrytypes.TelemetryFieldKey{Name: "status", FieldContext: telemetrytypes.FieldContextAttribute, FieldDataType: telemetrytypes.FieldDataTypeInt64}},
		{name: "BlankName", field: telemetrytypes.TelemetryFieldKey{Name: " ", FieldContext: telemetrytypes.FieldContextAttribute}, errMsg: "field.name: is required"},
		{name: "NoContext", field: telemetrytypes.TelemetryFieldKey{Name: "user"}, errMsg: "field.fieldContext: must be resource, attribute or body"},
		{name: "ScopeContext", field: telemetrytypes.TelemetryFieldKey{Name: "name", FieldContext: telemetrytypes.FieldContextScope}, errMsg: "field.fieldContext: must be resource, attribute or body"},
		{name: "LogContext", field: telemetrytypes.TelemetryFieldKey{Name: "severity_text", FieldContext: telemetrytypes.FieldContextLog}, errMsg: "field.fieldContext: must be resource, attribute or body"},
		{name: "TracesSignal", field: telemetrytypes.TelemetryFieldKey{Name: "level", FieldContext: telemetrytypes.FieldContextAttribute, Signal: telemetrytypes.SignalTraces}, errMsg: "field.signal: must be logs"},
		{name: "Empty", errMsg: "field.name: is required"},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			err := validateField("field", testCase.field)
			if testCase.errMsg == "" {
				assert.NoError(t, err)
				return
			}
			assert.EqualError(t, err, testCase.errMsg)
		})
	}
}
