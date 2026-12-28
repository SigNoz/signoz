package logpipelinetypes

import "github.com/SigNoz/signoz/pkg/types/telemetrytypes"

type SeveritySpec struct {
	ParseFrom     telemetrytypes.TelemetryFieldKey `json:"parseFrom" required:"true" description:"The field to read the severity from."`
	Mapping       SeverityMapping                  `json:"mapping" required:"true" description:"Severity levels (trace, debug, info, warn, error, fatal) and the values that mean them."`
	OverwriteText bool                             `json:"overwriteText" required:"true" description:"Replaces severity_text with the mapped level."`
}

func (spec SeveritySpec) Validate() error {
	if err := validateField("parseFrom", spec.ParseFrom); err != nil {
		return err
	}

	return withPath("mapping", spec.Mapping.Validate())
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
