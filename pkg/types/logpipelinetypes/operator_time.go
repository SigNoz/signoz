package logpipelinetypes

import "github.com/SigNoz/signoz/pkg/types/telemetrytypes"

type TimeSpec struct {
	ParseFrom  telemetrytypes.TelemetryFieldKey `json:"parseFrom" required:"true" description:"The field to read the timestamp from."`
	LayoutType TimeLayoutType                   `json:"layoutType" required:"true" description:"How layout is read."`
	Layout     TimeLayout                       `json:"layout" required:"true" description:"For epoch, the unit: s, ms, us, ns, s.ms, s.us or s.ns. For strptime, a format like %Y-%m-%dT%H:%M:%S%z."`
}

func (spec TimeSpec) Validate() error {
	if err := validateField("parseFrom", spec.ParseFrom); err != nil {
		return err
	}
	if err := spec.LayoutType.Validate(); err != nil {
		return withPath("layoutType", err)
	}

	return withPath("layout", spec.Layout.Validate(spec.LayoutType))
}

type operatorTime struct {
	Kind string   `json:"kind" required:"true" enum:"time" description:"The kind of operator."`
	Spec TimeSpec `json:"spec" required:"true" description:"Sets the timestamp of a log from one of its fields."`
}

func (operatorTime) operatorKind() OperatorKind {
	return OperatorKindTime
}

func (operatorTime) schemaName() string {
	return "LogpipelinetypesOperatorTime"
}

func (operatorTime) newSpec() OperatorSpec {
	return &TimeSpec{}
}
