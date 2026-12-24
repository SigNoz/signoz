package logpipelinetypes

import (
	"fmt"
	"regexp"
	"slices"
	"strconv"

	"github.com/swaggest/jsonschema-go"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/types/pipelinetypes"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
)

type RegexSpec struct {
	Regex     Regex                            `json:"regex" required:"true" description:"The regular expression, in Go syntax. Each named capture group becomes a field."`
	ParseFrom telemetrytypes.TelemetryFieldKey `json:"parseFrom" required:"true" description:"The field to parse; with an empty name, the whole context."`
	ParseTo   telemetrytypes.TelemetryFieldKey `json:"parseTo" required:"true" description:"The field the captures are written under; with an empty name, the whole context."`
}

type Regex string

func (spec RegexSpec) Validate() error {
	if err := spec.Regex.Validate(); err != nil {
		return errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "regex: %s", err.Error())
	}
	if err := validateFieldOrContext("parseFrom", spec.ParseFrom); err != nil {
		return err
	}

	return validateFieldOrContext("parseTo", spec.ParseTo)
}

func (regex Regex) Validate() error {
	if regex == "" {
		return errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "is required")
	}

	compiled, err := regexp.Compile(string(regex))
	if err != nil {
		return errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "%s", err.Error())
	}
	if !slices.ContainsFunc(compiled.SubexpNames(), func(name string) bool { return name != "" }) {
		return errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "must have at least one named capture group, like (?P<name>...)")
	}

	return nil
}

func (Regex) PrepareJSONSchema(schema *jsonschema.Schema) error {
	schema.WithFormat("regex")
	return nil
}

func (spec RegexSpec) Compile(id string, _ CompileContext) ([]pipelinetypes.PipelineOperator, error) {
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

type operatorRegex struct {
	Kind string    `json:"kind" required:"true" enum:"regex" description:"The kind of operator."`
	Spec RegexSpec `json:"spec" required:"true" description:"Parses a field with a regular expression into its named capture groups."`
}

func (operatorRegex) operatorKind() OperatorKind {
	return OperatorKindRegex
}

func (operatorRegex) schemaName() string {
	return "LogpipelinetypesOperatorRegex"
}

func (operatorRegex) newSpec() OperatorSpec {
	return &RegexSpec{}
}
