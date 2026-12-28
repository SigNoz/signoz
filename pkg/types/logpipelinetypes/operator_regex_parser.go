package logpipelinetypes

import "github.com/SigNoz/signoz/pkg/types/telemetrytypes"

type RegexParserSpec struct {
	PatternType PatternType                      `json:"patternType" required:"true" description:"How pattern is read."`
	Pattern     Pattern                          `json:"pattern" required:"true" description:"For regex, a regular expression in Go syntax. For grok, a grok pattern like %{IP:client}. Each named capture becomes a field."`
	ParseFrom   telemetrytypes.TelemetryFieldKey `json:"parseFrom" required:"true" description:"The field to parse; with an empty name, the whole context."`
	ParseTo     telemetrytypes.TelemetryFieldKey `json:"parseTo" required:"true" description:"The field the captures are written under; with an empty name, the whole context."`
}

func (spec RegexParserSpec) Validate() error {
	if err := spec.PatternType.Validate(); err != nil {
		return withPath("patternType", err)
	}
	if err := spec.Pattern.Validate(spec.PatternType); err != nil {
		return withPath("pattern", err)
	}
	if err := validateFieldOrContext("parseFrom", spec.ParseFrom); err != nil {
		return err
	}

	return validateFieldOrContext("parseTo", spec.ParseTo)
}

type operatorRegexParser struct {
	Kind string          `json:"kind" required:"true" enum:"regex" description:"The kind of operator."`
	Spec RegexParserSpec `json:"spec" required:"true" description:"Parses a field with a regular expression or a grok pattern into its named captures."`
}

func (operatorRegexParser) operatorKind() OperatorKind {
	return OperatorKindRegexParser
}

func (operatorRegexParser) schemaName() string {
	return "LogpipelinetypesOperatorRegexParser"
}

func (operatorRegexParser) newSpec() OperatorSpec {
	return &RegexParserSpec{}
}
