package logpipelinetypes

import (
	"fmt"
	"strconv"

	"github.com/SigNoz/signoz/pkg/types/pipelinetypes"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
)

type RegexParserSpec struct {
	Regex     Regex                            `json:"regex" required:"true" description:"The regular expression, in Go syntax. Each named capture group becomes a field."`
	ParseFrom telemetrytypes.TelemetryFieldKey `json:"parseFrom" description:"The field to parse. Defaults to the whole body."`
	ParseTo   telemetrytypes.TelemetryFieldKey `json:"parseTo" description:"The field the captures are written under; without a name, the whole context. Defaults to attributes."`
}

func (spec RegexParserSpec) Validate() error {
	if err := spec.Regex.Validate(); err != nil {
		return withPath("regex", err)
	}
	if spec.Regex.NamedGroups() == 0 {
		return newInvalidInputf("regex: must have at least one named capture group, like (?P<name>...)")
	}
	if err := validateFieldOrContext("parseFrom", spec.ParseFrom); err != nil {
		return err
	}

	return validateFieldOrContext("parseTo", spec.ParseTo)
}

func (spec RegexParserSpec) Compile(id string, _ CompileContext) ([]pipelinetypes.PipelineOperator, error) {
	parseFrom := stanzaField(spec.ParseFrom)
	check, err := notNilCheck(parseFrom)
	if err != nil {
		return nil, withPath("parseFrom", err)
	}

	return []pipelinetypes.PipelineOperator{{
		Type:      "regex_parser",
		ID:        id,
		Regex:     string(spec.Regex),
		ParseFrom: parseFrom,
		ParseTo:   stanzaField(spec.ParseTo),
		If:        fmt.Sprintf("%s && %s matches %s", check, parseFrom, strconv.Quote(string(spec.Regex))),
	}}, nil
}

type operatorRegexParser struct {
	Kind string          `json:"kind" required:"true" enum:"regex_parser" description:"The kind of operator."`
	Spec RegexParserSpec `json:"spec" required:"true" description:"Parses a field with a regular expression into its named capture groups."`
}

func (operatorRegexParser) operatorKind() OperatorKind {
	return OperatorKindRegexParser
}

func (operatorRegexParser) schemaName() string {
	return "LogpipelinetypesOperatorRegexParser"
}

func (operatorRegexParser) newSpec() OperatorSpec {
	return &RegexParserSpec{ParseFrom: telemetrytypes.TelemetryFieldKey{FieldContext: telemetrytypes.FieldContextBody}, ParseTo: telemetrytypes.TelemetryFieldKey{FieldContext: telemetrytypes.FieldContextAttribute}}
}
