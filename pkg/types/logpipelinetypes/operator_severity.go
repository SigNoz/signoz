package logpipelinetypes

import (
	"fmt"
	"maps"
	"slices"
	"strings"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
)

var severityLevels = []string{"trace", "debug", "info", "warn", "error", "fatal"}

type SeveritySpec struct {
	ParseFrom     telemetrytypes.TelemetryFieldKey `json:"parseFrom" required:"true" description:"The field to read the severity from."`
	Mapping       SeverityMapping                  `json:"mapping" required:"true" description:"Severity levels (trace, debug, info, warn, error, fatal) and the values that mean them."`
	OverwriteText bool                             `json:"overwriteText" required:"true" description:"Replaces severity_text with the mapped level."`
}

// SeverityMapping maps a severity level to the values that mean it.
type SeverityMapping map[string][]string

func (spec SeveritySpec) Validate() error {
	if err := validateField("parseFrom", spec.ParseFrom); err != nil {
		return err
	}

	if err := spec.Mapping.Validate(); err != nil {
		return errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "mapping: %s", err.Error())
	}

	return nil
}

func (mapping SeverityMapping) Validate() error {
	if mapping == nil {
		return errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "is required")
	}

	for _, level := range slices.Sorted(maps.Keys(mapping)) {
		if !slices.Contains(severityLevels, level) {
			return errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "%q is not a severity level; use one of %s", level, strings.Join(severityLevels, ", "))
		}
	}

	return nil
}

func (spec SeveritySpec) Compile(id string, _ CompileContext) ([]StanzaOperator, error) {
	parseFrom := stanzaField(spec.ParseFrom)
	condition, err := severityParserCondition(parseFrom)
	if err != nil {
		return nil, errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "parseFrom: %s", err.Error())
	}

	var mapping map[string][]string
	if len(spec.Mapping) > 0 {
		mapping = spec.Mapping
	}

	return []StanzaOperator{&StanzaSeverityParser{StanzaBase: StanzaBase{Type: "severity_parser", ID: id, If: condition}, ParseFrom: parseFrom, Mapping: mapping, OverwriteText: spec.OverwriteText}}, nil
}

type StanzaSeverityParser struct {
	StanzaBase    `yaml:",inline"`
	ParseFrom     string              `yaml:"parse_from,omitempty"`
	Mapping       map[string][]string `yaml:"mapping,omitempty"`
	OverwriteText bool                `yaml:"overwrite_text,omitempty"`
}

type operatorSeverity struct {
	Kind string       `json:"kind" required:"true" enum:"severity" description:"The kind of operator."`
	Spec SeveritySpec `json:"spec" required:"true" description:"Sets the severity of a log from one of its fields."`
}

func (operatorSeverity) operatorKind() OperatorKind {
	return OperatorKindSeverity
}

func (operatorSeverity) schemaName() string {
	return "LogpipelinetypesOperatorSeverity"
}

func (operatorSeverity) newSpec() OperatorSpec {
	return &SeveritySpec{}
}

// severityParserCondition skips values the parser can't map: anything but a
// string or a whole number.
func severityParserCondition(parseFrom string) (string, error) {
	check, err := notNilCheck(parseFrom)
	if err != nil {
		return "", err
	}

	return fmt.Sprintf(`%s && ( type(%s) == "string" || ( type(%s) in ["int", "float"] && %s == float(int(%s)) ) )`, check, parseFrom, parseFrom, parseFrom, parseFrom), nil
}

// DefaultSeverityMapping is what a severity parser without a mapping of its own uses.
var DefaultSeverityMapping = map[string][]string{
	"trace": {"TRACE", "Trace", "trace", "trc", "Trc"},
	"debug": {"DEBUG", "Debug", "debug", "dbg", "Dbg"},
	"info":  {"INFO", "Info", "info"},
	"warn":  {"WARN", "Warn", "warn", "warning", "Warning", "wrn", "Wrn"},
	"error": {"ERROR", "Error", "error", "err", "Err", "ERR", "fail", "Fail", "FAIL"},
	"fatal": {"FATAL", "Fatal", "fatal", "critical", "Critical", "CRITICAL", "crit", "Crit", "CRIT",
		"panic", "Panic", "PANIC"},
}
