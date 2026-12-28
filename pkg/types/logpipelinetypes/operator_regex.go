package logpipelinetypes

import "github.com/SigNoz/signoz/pkg/types/telemetrytypes"

type RegexSpec struct {
	Regex     Regex                            `json:"regex" required:"true" description:"The regular expression, in Go syntax. Each named capture group becomes a field."`
	ParseFrom telemetrytypes.TelemetryFieldKey `json:"parseFrom" required:"true" description:"The field to parse; with an empty name, the whole context."`
	ParseTo   telemetrytypes.TelemetryFieldKey `json:"parseTo" required:"true" description:"The field the captures are written under; with an empty name, the whole context."`
}

func (spec RegexSpec) Validate() error {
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
