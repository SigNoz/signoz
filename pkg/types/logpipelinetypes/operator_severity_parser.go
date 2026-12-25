package logpipelinetypes

import (
	"fmt"

	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
)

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

type SeverityParserSpec struct {
	ParseFrom     telemetrytypes.TelemetryFieldKey `json:"parseFrom" required:"true" description:"The field to read the severity from."`
	Mapping       SeverityMapping                  `json:"mapping" description:"Severity levels (trace, debug, info, warn, error, fatal) and the values that mean them."`
	OverwriteText bool                             `json:"overwriteText" description:"Replaces severity_text with the mapped level."`
}

func (spec SeverityParserSpec) Validate() error {
	if err := validateField("parseFrom", spec.ParseFrom); err != nil {
		return err
	}

	return withPath("mapping", spec.Mapping.Validate())
}

func (spec SeverityParserSpec) Compile(id string, _ CompileContext) ([]StanzaOperator, error) {
	parseFrom := stanzaField(spec.ParseFrom)
	condition, err := severityParserCondition(parseFrom)
	if err != nil {
		return nil, withPath("parseFrom", err)
	}

	var mapping map[string][]string
	if len(spec.Mapping) > 0 {
		mapping = spec.Mapping
	}

	return []StanzaOperator{{Type: "severity_parser", ID: id, ParseFrom: parseFrom, Mapping: mapping, OverwriteText: spec.OverwriteText, If: condition}}, nil
}

type operatorSeverityParser struct {
	Kind string             `json:"kind" required:"true" enum:"severity_parser" description:"The kind of operator."`
	Spec SeverityParserSpec `json:"spec" required:"true" description:"Sets the severity of a log from one of its fields."`
}

func (operatorSeverityParser) operatorKind() OperatorKind {
	return OperatorKindSeverityParser
}

func (operatorSeverityParser) schemaName() string {
	return "LogpipelinetypesOperatorSeverityParser"
}

func (operatorSeverityParser) newSpec() OperatorSpec {
	return &SeverityParserSpec{}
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
