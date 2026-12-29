package logpipelinetypes

import (
	"regexp"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/swaggest/jsonschema-go"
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
	if spec.Regex.NamedGroups() == 0 {
		return errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "regex: must have at least one named capture group, like (?P<name>...)")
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

	if _, err := regexp.Compile(string(regex)); err != nil {
		return errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "%s", err.Error())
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
