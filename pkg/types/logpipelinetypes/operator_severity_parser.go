package logpipelinetypes

import (
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

var OperatorKindSeverityParser = OperatorKind{valuer.NewString("severity_parser")}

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
