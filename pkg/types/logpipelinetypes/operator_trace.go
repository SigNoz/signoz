package logpipelinetypes

import (
	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
)

type TraceSpec struct {
	TraceID    *TraceField `json:"traceId" required:"true" nullable:"true" description:"Where the trace id is read from, or null to skip."`
	SpanID     *TraceField `json:"spanId" required:"true" nullable:"true" description:"Where the span id is read from, or null to skip."`
	TraceFlags *TraceField `json:"traceFlags" required:"true" nullable:"true" description:"Where the trace flags are read from, or null to skip."`
}

type TraceField struct {
	ParseFrom telemetrytypes.TelemetryFieldKey `json:"parseFrom" required:"true" description:"The field to read."`
}

func (spec TraceSpec) Validate() error {
	if spec.TraceID == nil && spec.SpanID == nil && spec.TraceFlags == nil {
		return errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "traceId: at least one of traceId, spanId and traceFlags must be set")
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

func (spec TraceSpec) Compile(id string, _ CompileContext) ([]StanzaOperator, error) {
	operator := &StanzaTraceParser{StanzaBase: StanzaBase{Type: "trace_parser", ID: id}}
	if spec.TraceID != nil {
		operator.TraceID = &StanzaParseFrom{ParseFrom: stanzaField(spec.TraceID.ParseFrom)}
	}
	if spec.SpanID != nil {
		operator.SpanID = &StanzaParseFrom{ParseFrom: stanzaField(spec.SpanID.ParseFrom)}
	}
	if spec.TraceFlags != nil {
		operator.TraceFlags = &StanzaParseFrom{ParseFrom: stanzaField(spec.TraceFlags.ParseFrom)}
	}

	return []StanzaOperator{operator}, nil
}

type StanzaTraceParser struct {
	StanzaBase `yaml:",inline"`
	TraceID    *StanzaParseFrom `yaml:"trace_id,omitempty"`
	SpanID     *StanzaParseFrom `yaml:"span_id,omitempty"`
	TraceFlags *StanzaParseFrom `yaml:"trace_flags,omitempty"`
}

type operatorTrace struct {
	Kind string    `json:"kind" required:"true" enum:"trace" description:"The kind of operator."`
	Spec TraceSpec `json:"spec" required:"true" description:"Sets the trace id, span id and trace flags of a log from its fields."`
}

func (operatorTrace) operatorKind() OperatorKind {
	return OperatorKindTrace
}

func (operatorTrace) schemaName() string {
	return "LogpipelinetypesOperatorTrace"
}

func (operatorTrace) newSpec() OperatorSpec {
	return &TraceSpec{}
}
