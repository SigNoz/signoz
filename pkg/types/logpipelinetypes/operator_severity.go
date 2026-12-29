package logpipelinetypes

import (
	"maps"
	"slices"
	"strings"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
)

var severityLevels = []string{"trace", "debug", "info", "warn", "error", "fatal"}

type SeveritySpec struct {
	ParseFrom     telemetrytypes.TelemetryFieldKey `json:"parseFrom" required:"true" description:"The field to read the severity from."`
	Mapping       SeverityMapping                  `json:"mapping" required:"true" description:"Severity levels (trace, debug, info, warn, error, fatal) and the values that mean them."`
	OverwriteText bool                             `json:"overwriteText" required:"true" description:"Replaces severity_text with the mapped level."`
}

// SeverityMapping maps a severity level to the values that mean it.
type SeverityMapping map[string][]string

func (spec SeveritySpec) Validate() error {
	if err := validateField("parseFrom", spec.ParseFrom); err != nil {
		return err
	}

	if err := spec.Mapping.Validate(); err != nil {
		return errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "mapping: %s", err.Error())
	}

	return nil
}

func (mapping SeverityMapping) Validate() error {
	if mapping == nil {
		return errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "is required")
	}

	for _, level := range slices.Sorted(maps.Keys(mapping)) {
		if !slices.Contains(severityLevels, level) {
			return errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "%q is not a severity level; use one of %s", level, strings.Join(severityLevels, ", "))
		}
	}

	return nil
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
