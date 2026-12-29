package logpipelinetypes

import (
	"github.com/swaggest/jsonschema-go"
	"github.com/vjeantet/grok"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
)

type GrokSpec struct {
	Pattern   GrokPattern                      `json:"pattern" required:"true" description:"The grok pattern. Each named capture becomes a field."`
	ParseFrom telemetrytypes.TelemetryFieldKey `json:"parseFrom" required:"true" description:"The field to parse; with an empty name, the whole context."`
	ParseTo   telemetrytypes.TelemetryFieldKey `json:"parseTo" required:"true" description:"The field the captures are written under; with an empty name, the whole context."`
}

type GrokPattern string

func (spec GrokSpec) Validate() error {
	if err := spec.Pattern.Validate(); err != nil {
		return errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "pattern: %s", err.Error())
	}
	if err := validateFieldOrContext("parseFrom", spec.ParseFrom); err != nil {
		return err
	}

	return validateFieldOrContext("parseTo", spec.ParseTo)
}

func (pattern GrokPattern) Validate() error {
	if pattern == "" {
		return errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "is required")
	}

	// Same config as the collector's grok_parser.
	g, err := grok.NewWithConfig(&grok.Config{NamedCapturesOnly: true})
	if err != nil {
		return errors.WrapInternalf(err, ErrCodeLogPipelineInvalidInput, "failed to load grok patterns")
	}
	if _, err := g.Match(string(pattern), ""); err != nil {
		return errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "%s", err.Error())
	}

	return nil
}

func (GrokPattern) PrepareJSONSchema(schema *jsonschema.Schema) error {
	schema.WithFormat("grok")
	return nil
}

func (spec GrokSpec) Compile(id string, _ CompileContext) ([]StanzaOperator, error) {
	parseFrom := stanzaField(spec.ParseFrom)
	check, err := notNilCheck(parseFrom)
	if err != nil {
		return nil, errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "parseFrom: %s", err.Error())
	}

	return []StanzaOperator{&StanzaGrokParser{StanzaBase: StanzaBase{Type: "grok_parser", ID: id, If: check}, Pattern: string(spec.Pattern), ParseFrom: parseFrom, ParseTo: stanzaField(spec.ParseTo)}}, nil
}

type StanzaGrokParser struct {
	StanzaBase `yaml:",inline"`
	ParseTo    string `yaml:"parse_to,omitempty"`
	Pattern    string `yaml:"pattern,omitempty"`
	ParseFrom  string `yaml:"parse_from,omitempty"`
}

type operatorGrok struct {
	Kind string   `json:"kind" required:"true" enum:"grok" description:"The kind of operator."`
	Spec GrokSpec `json:"spec" required:"true" description:"Parses a field with a grok pattern into named fields."`
}

func (operatorGrok) operatorKind() OperatorKind {
	return OperatorKindGrok
}

func (operatorGrok) schemaName() string {
	return "LogpipelinetypesOperatorGrok"
}

func (operatorGrok) newSpec() OperatorSpec {
	return &GrokSpec{}
}
