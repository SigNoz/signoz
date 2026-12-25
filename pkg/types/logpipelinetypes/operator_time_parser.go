package logpipelinetypes

import (
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

var OperatorKindTimeParser = OperatorKind{valuer.NewString("time_parser")}

type TimeParserSpec struct {
	ParseFrom  telemetrytypes.TelemetryFieldKey `json:"parseFrom" required:"true" description:"The field to read the timestamp from."`
	LayoutType TimeLayoutType                   `json:"layoutType" required:"true" description:"How layout is read."`
	Layout     TimeLayout                       `json:"layout" required:"true" description:"For epoch, the unit: s, ms, us, ns, s.ms, s.us or s.ns. For strptime, a format like %Y-%m-%dT%H:%M:%S%z."`
}

func (spec TimeParserSpec) Validate() error {
	if err := validateField("parseFrom", spec.ParseFrom); err != nil {
		return err
	}
	if err := spec.LayoutType.Validate(); err != nil {
		return withPath("layoutType", err)
	}

	return withPath("layout", spec.Layout.Validate(spec.LayoutType))
}

type operatorTimeParser struct {
	Kind string         `json:"kind" required:"true" enum:"time_parser" description:"The kind of operator."`
	Spec TimeParserSpec `json:"spec" required:"true" description:"Sets the timestamp of a log from one of its fields."`
}

func (operatorTimeParser) operatorKind() OperatorKind {
	return OperatorKindTimeParser
}

func (operatorTimeParser) schemaName() string {
	return "LogpipelinetypesOperatorTimeParser"
}

func (operatorTimeParser) newSpec() OperatorSpec {
	return &TimeParserSpec{}
}
