package logpipelinetypes

import (
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

var OperatorKindTraceParser = OperatorKind{valuer.NewString("trace_parser")}

type TraceParserSpec struct {
	TraceID    *TraceField `json:"traceId" description:"Where the trace id is read from."`
	SpanID     *TraceField `json:"spanId" description:"Where the span id is read from."`
	TraceFlags *TraceField `json:"traceFlags" description:"Where the trace flags are read from."`
}

type TraceField struct {
	ParseFrom telemetrytypes.TelemetryFieldKey `json:"parseFrom" required:"true" description:"The field to read."`
}

func (spec TraceParserSpec) Validate() error {
	if spec.TraceID == nil && spec.SpanID == nil && spec.TraceFlags == nil {
		return newInvalidInputf("traceId: at least one of traceId, spanId and traceFlags must be set")
	}
	if spec.TraceID != nil {
		if err := validateField("traceId.parseFrom", spec.TraceID.ParseFrom); err != nil {
			return err
		}
	}
	if spec.SpanID != nil {
		if err := validateField("spanId.parseFrom", spec.SpanID.ParseFrom); err != nil {
			return err
		}
	}
	if spec.TraceFlags != nil {
		return validateField("traceFlags.parseFrom", spec.TraceFlags.ParseFrom)
	}

	return nil
}

type operatorTraceParser struct {
	Kind string          `json:"kind" required:"true" enum:"trace_parser" description:"The kind of operator."`
	Spec TraceParserSpec `json:"spec" required:"true" description:"Sets the trace id, span id and trace flags of a log from its fields."`
}

func (operatorTraceParser) operatorKind() OperatorKind {
	return OperatorKindTraceParser
}

func (operatorTraceParser) schemaName() string {
	return "LogpipelinetypesOperatorTraceParser"
}

func (operatorTraceParser) newSpec() OperatorSpec {
	return &TraceParserSpec{}
}
