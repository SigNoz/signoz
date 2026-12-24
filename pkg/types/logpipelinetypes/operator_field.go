package logpipelinetypes

import (
	"maps"
	"regexp"
	"slices"
	"strings"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/types/pipelinetypes"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/SigNoz/signoz/pkg/valuer"
	"github.com/swaggest/jsonschema-go"
	"github.com/vjeantet/grok"
)

var (
	TimeLayoutTypeEpoch    = TimeLayoutType{valuer.NewString("epoch")}
	TimeLayoutTypeStrptime = TimeLayoutType{valuer.NewString("strptime")}
)

var (
	// operatorFieldContexts are the contexts the collector's pipeline operators can address.
	operatorFieldContexts = []telemetrytypes.FieldContext{
		telemetrytypes.FieldContextResource,
		telemetrytypes.FieldContextAttribute,
		telemetrytypes.FieldContextBody,
	}
	epochLayouts       = []string{"s", "ms", "us", "ns", "s.ms", "s.us", "s.ns"}
	severityLevels     = []string{"trace", "debug", "info", "warn", "error", "fatal"}
	jsonMappingKeys    = []string{"host", "service", "environment", "severity", "trace_id", "span_id", "trace_flags", "message"}
	jsonMappingOrder   = []string{"host", "service", "trace_id", "span_id", "trace_flags", "severity", "environment", "message"}
	jsonMappingTargets = map[string]string{
		"host":        `resource["host.name"]`,
		"service":     `resource["service.name"]`,
		"environment": `resource["deployment.environment.name"]`,
		"message":     "body",
	}
)

type Regex string

type GrokPattern string

type TimeLayout string

type TimeLayoutType struct {
	valuer.String
}

// SeverityMapping maps a severity level to the values that mean it.
type SeverityMapping map[string][]string

// JSONMapping maps a well-known field to the JSON keys it is read from, in priority order.
type JSONMapping map[string][]string

func (regex Regex) Validate() error {
	if regex == "" {
		return newInvalidInputf("is required")
	}

	if _, err := regexp.Compile(string(regex)); err != nil {
		return newInvalidInputf("%s", err.Error())
	}

	return nil
}

func (regex Regex) NamedGroups() int {
	compiled, err := regexp.Compile(string(regex))
	if err != nil {
		return 0
	}

	count := 0
	for _, name := range compiled.SubexpNames() {
		if name != "" {
			count++
		}
	}

	return count
}

func (Regex) PrepareJSONSchema(schema *jsonschema.Schema) error {
	schema.WithFormat("regex")
	return nil
}

func (pattern GrokPattern) Validate() error {
	if pattern == "" {
		return newInvalidInputf("is required")
	}

	// Same config as the collector's grok_parser.
	g, err := grok.NewWithConfig(&grok.Config{NamedCapturesOnly: true})
	if err != nil {
		return errors.WrapInternalf(err, ErrCodeLogPipelineInvalidInput, "failed to load grok patterns")
	}
	if _, err := g.Match(string(pattern), ""); err != nil {
		return newInvalidInputf("%s", err.Error())
	}

	return nil
}

func (GrokPattern) PrepareJSONSchema(schema *jsonschema.Schema) error {
	schema.WithFormat("grok")
	return nil
}

func (TimeLayoutType) Enum() []any {
	return []any{
		TimeLayoutTypeEpoch,
		TimeLayoutTypeStrptime,
	}
}

func (layoutType TimeLayoutType) Validate() error {
	switch layoutType {
	case TimeLayoutTypeEpoch, TimeLayoutTypeStrptime:
		return nil
	default:
		return newInvalidInputf("must be epoch or strptime")
	}
}

func (layout TimeLayout) Validate(layoutType TimeLayoutType) error {
	if layout == "" {
		return newInvalidInputf("is required")
	}

	switch layoutType {
	case TimeLayoutTypeEpoch:
		if !slices.Contains(epochLayouts, string(layout)) {
			return newInvalidInputf("must be one of %s", strings.Join(epochLayouts, ", "))
		}
	case TimeLayoutTypeStrptime:
		if _, err := pipelinetypes.RegexForStrptimeLayout(string(layout)); err != nil {
			return newInvalidInputf("%s", err.Error())
		}
	}

	return nil
}

func (mapping SeverityMapping) Validate() error {
	for _, level := range slices.Sorted(maps.Keys(mapping)) {
		if !slices.Contains(severityLevels, level) {
			return newInvalidInputf("%q is not a severity level; use one of %s", level, strings.Join(severityLevels, ", "))
		}
	}

	return nil
}

func (mapping JSONMapping) Validate() error {
	for _, key := range slices.Sorted(maps.Keys(mapping)) {
		if !slices.Contains(jsonMappingKeys, key) {
			return newInvalidInputf("%q is not a mapping key; use one of %s", key, strings.Join(jsonMappingKeys, ", "))
		}
	}

	return nil
}

// validateField checks a field an operator reads or writes. Its data type is not
// checked: operators move values without converting them.
func validateField(path string, field telemetrytypes.TelemetryFieldKey) error {
	if strings.TrimSpace(field.Name) == "" {
		return newInvalidInputf("%s.name: is required", path)
	}

	return validateFieldOrContext(path, field)
}

// validateFieldOrContext is validateField for a parser's source or target, where a
// field without a name means its whole context, like the whole body.
func validateFieldOrContext(path string, field telemetrytypes.TelemetryFieldKey) error {
	if !slices.Contains(operatorFieldContexts, field.FieldContext) {
		return newInvalidInputf("%s.fieldContext: must be resource, attribute or body", path)
	}
	if field.Signal != telemetrytypes.SignalUnspecified && field.Signal != telemetrytypes.SignalLogs {
		return newInvalidInputf("%s.signal: must be logs", path)
	}

	return nil
}

// withPath prefixes the message of err, when there is one, with path.
func withPath(path string, err error) error {
	if err == nil {
		return nil
	}

	return newInvalidInputf("%s: %s", path, err.Error())
}
