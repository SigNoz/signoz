package logpipelinetypes

import (
	"github.com/SigNoz/signoz/pkg/types/pipelinetypes"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
)

type GrokParserSpec struct {
	Pattern   GrokPattern                      `json:"pattern" required:"true" description:"The grok pattern. Each named capture becomes a field."`
	ParseFrom telemetrytypes.TelemetryFieldKey `json:"parseFrom" description:"The field to parse. Defaults to the whole body."`
	ParseTo   telemetrytypes.TelemetryFieldKey `json:"parseTo" description:"The field the captures are written under; without a name, the whole context. Defaults to attributes."`
}

func (spec GrokParserSpec) Validate() error {
	if err := spec.Pattern.Validate(); err != nil {
		return withPath("pattern", err)
	}
	if err := validateFieldOrContext("parseFrom", spec.ParseFrom); err != nil {
		return err
	}

	return validateFieldOrContext("parseTo", spec.ParseTo)
}

func (spec GrokParserSpec) Compile(id string, _ CompileContext) ([]pipelinetypes.PipelineOperator, error) {
	parseFrom := stanzaField(spec.ParseFrom)
	check, err := notNilCheck(parseFrom)
	if err != nil {
		return nil, withPath("parseFrom", err)
	}

	return []pipelinetypes.PipelineOperator{{Type: "grok_parser", ID: id, Pattern: string(spec.Pattern), ParseFrom: parseFrom, ParseTo: stanzaField(spec.ParseTo), If: check}}, nil
}

type operatorGrokParser struct {
	Kind string         `json:"kind" required:"true" enum:"grok_parser" description:"The kind of operator."`
	Spec GrokParserSpec `json:"spec" required:"true" description:"Parses a field with a grok pattern into named fields."`
}

func (operatorGrokParser) operatorKind() OperatorKind {
	return OperatorKindGrokParser
}

func (operatorGrokParser) schemaName() string {
	return "LogpipelinetypesOperatorGrokParser"
}

func (operatorGrokParser) newSpec() OperatorSpec {
	return &GrokParserSpec{ParseFrom: telemetrytypes.TelemetryFieldKey{FieldContext: telemetrytypes.FieldContextBody}, ParseTo: telemetrytypes.TelemetryFieldKey{FieldContext: telemetrytypes.FieldContextAttribute}}
}
