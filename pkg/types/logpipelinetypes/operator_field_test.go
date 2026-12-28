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

func TestValidateFieldOrContext(t *testing.T) {
	testCases := []struct {
		name   string
		field  telemetrytypes.TelemetryFieldKey
		errMsg string
	}{
		{name: "WholeBody", field: telemetrytypes.TelemetryFieldKey{FieldContext: telemetrytypes.FieldContextBody}},
		{name: "WholeAttributes", field: telemetrytypes.TelemetryFieldKey{FieldContext: telemetrytypes.FieldContextAttribute}},
		{name: "NamedField", field: telemetrytypes.TelemetryFieldKey{Name: "payload", FieldContext: telemetrytypes.FieldContextAttribute}},
		{name: "NoContext", errMsg: "field.fieldContext: must be resource, attribute or body"},
		{name: "TracesSignal", field: telemetrytypes.TelemetryFieldKey{FieldContext: telemetrytypes.FieldContextBody, Signal: telemetrytypes.SignalTraces}, errMsg: "field.signal: must be logs"},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			err := validateFieldOrContext("field", testCase.field)
			if testCase.errMsg == "" {
				assert.NoError(t, err)
				return
			}
			assert.EqualError(t, err, testCase.errMsg)
		})
	}
}

func TestRegexValidate(t *testing.T) {
	testCases := []struct {
		name   string
		regex  Regex
		errMsg string
	}{
		{name: "Valid", regex: `^(?P<level>\w+)$`},
		{name: "Empty", regex: "", errMsg: "is required"},
		{name: "Unclosed", regex: "(?P<a>", errMsg: "missing closing )"},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			err := testCase.regex.Validate()
			if testCase.errMsg == "" {
				assert.NoError(t, err)
				return
			}
			assert.ErrorContains(t, err, testCase.errMsg)
		})
	}
}

func TestRegexNamedGroups(t *testing.T) {
	testCases := []struct {
		name  string
		regex Regex
		want  int
	}{
		{name: "None", regex: `^\w+$`, want: 0},
		{name: "UnnamedOnly", regex: `^(\w+)$`, want: 0},
		{name: "Two", regex: `^(?P<a>\w+) (\d) (?P<b>.*)$`, want: 2},
		{name: "Invalid", regex: "(", want: 0},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			assert.Equal(t, testCase.want, testCase.regex.NamedGroups())
		})
	}
}

func TestGrokPatternValidate(t *testing.T) {
	testCases := []struct {
		name    string
		pattern GrokPattern
		errMsg  string
	}{
		{name: "Valid", pattern: "%{IP:client} %{WORD:method}"},
		{name: "Empty", pattern: "", errMsg: "is required"},
		{name: "UnknownPatternName", pattern: "%{NOPE:x}", errMsg: "NOPE"},
		{name: "InvalidRegex", pattern: "%{IP:client} (", errMsg: "missing closing )"},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			err := testCase.pattern.Validate()
			if testCase.errMsg == "" {
				assert.NoError(t, err)
				return
			}
			assert.ErrorContains(t, err, testCase.errMsg)
		})
	}
}

func TestTimeLayoutValidate(t *testing.T) {
	testCases := []struct {
		name       string
		layout     TimeLayout
		layoutType TimeLayoutType
		errMsg     string
	}{
		{name: "Epoch", layout: "ms", layoutType: TimeLayoutTypeEpoch},
		{name: "EpochFraction", layout: "s.us", layoutType: TimeLayoutTypeEpoch},
		{name: "Strptime", layout: "%Y-%m-%dT%H:%M:%S%z", layoutType: TimeLayoutTypeStrptime},
		{name: "Empty", layout: "", layoutType: TimeLayoutTypeEpoch, errMsg: "is required"},
		{name: "EpochUnknown", layout: "minutes", layoutType: TimeLayoutTypeEpoch, errMsg: "must be one of s, ms, us, ns, s.ms, s.us, s.ns"},
		{name: "StrptimeUnknownDirective", layout: "%Q", layoutType: TimeLayoutTypeStrptime, errMsg: "unsupported ctimefmt directive: %Q"},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			err := testCase.layout.Validate(testCase.layoutType)
			if testCase.errMsg == "" {
				assert.NoError(t, err)
				return
			}
			assert.ErrorContains(t, err, testCase.errMsg)
		})
	}
}

func TestSeverityMappingValidate(t *testing.T) {
	testCases := []struct {
		name    string
		mapping SeverityMapping
		errMsg  string
	}{
		{name: "Nil", errMsg: "is required"},
		{name: "Empty", mapping: SeverityMapping{}},
		{name: "AllLevels", mapping: SeverityMapping{"trace": {"t"}, "debug": {"d"}, "info": {"i"}, "warn": {"w"}, "error": {"e"}, "fatal": {"f"}}},
		{name: "UnknownLevel", mapping: SeverityMapping{"critical": {"crit"}}, errMsg: `"critical" is not a severity level`},
		{name: "UppercaseLevel", mapping: SeverityMapping{"ERROR": {"E"}}, errMsg: `"ERROR" is not a severity level`},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			err := testCase.mapping.Validate()
			if testCase.errMsg == "" {
				assert.NoError(t, err)
				return
			}
			assert.ErrorContains(t, err, testCase.errMsg)
		})
	}
}

func TestJSONMappingValidate(t *testing.T) {
	testCases := []struct {
		name    string
		mapping JSONMapping
		errMsg  string
	}{
		{name: "Nil", errMsg: "is required"},
		{name: "Empty", mapping: JSONMapping{}},
		{name: "KnownKeys", mapping: JSONMapping{"host": {"hostname"}, "message": {"msg", "log"}}},
		{name: "UnknownKey", mapping: JSONMapping{"colour": {"c"}}, errMsg: `"colour" is not a mapping key`},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			err := testCase.mapping.Validate()
			if testCase.errMsg == "" {
				assert.NoError(t, err)
				return
			}
			assert.ErrorContains(t, err, testCase.errMsg)
		})
	}
}
