package logpipelinetypes

import (
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

var OperatorKindJSONParser = OperatorKind{valuer.NewString("json_parser")}

type JSONParserSpec struct {
	ParseFrom        telemetrytypes.TelemetryFieldKey `json:"parseFrom" description:"The field to parse. Defaults to the whole body."`
	ParseTo          telemetrytypes.TelemetryFieldKey `json:"parseTo" description:"The field the parsed keys are written under; without a name, the whole context. Defaults to attributes."`
	EnableFlattening bool                             `json:"enableFlattening" description:"Flattens nested objects into dotted keys."`
	EnablePaths      bool                             `json:"enablePaths" description:"With flattening, names each key by its full path."`
	PathPrefix       string                           `json:"pathPrefix" description:"With flattening and paths, a prefix for every key."`
	Mapping          JSONMapping                      `json:"mapping" description:"Well-known fields (host, service, environment, severity, trace_id, span_id, trace_flags, message) and the JSON keys they are read from, in priority order."`
}

func (spec JSONParserSpec) Validate() error {
	if err := validateFieldOrContext("parseFrom", spec.ParseFrom); err != nil {
		return err
	}
	if err := validateFieldOrContext("parseTo", spec.ParseTo); err != nil {
		return err
	}

	return withPath("mapping", spec.Mapping.Validate())
}

type operatorJSONParser struct {
	Kind string         `json:"kind" required:"true" enum:"json_parser" description:"The kind of operator."`
	Spec JSONParserSpec `json:"spec" required:"true" description:"Parses a JSON string field into fields."`
}

func (operatorJSONParser) operatorKind() OperatorKind {
	return OperatorKindJSONParser
}

func (operatorJSONParser) schemaName() string {
	return "LogpipelinetypesOperatorJSONParser"
}

func (operatorJSONParser) newSpec() OperatorSpec {
	return &JSONParserSpec{ParseFrom: telemetrytypes.TelemetryFieldKey{FieldContext: telemetrytypes.FieldContextBody}, ParseTo: telemetrytypes.TelemetryFieldKey{FieldContext: telemetrytypes.FieldContextAttribute}}
}
