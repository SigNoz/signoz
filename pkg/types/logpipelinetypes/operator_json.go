package logpipelinetypes

import "github.com/SigNoz/signoz/pkg/types/telemetrytypes"

type JSONSpec struct {
	ParseFrom        telemetrytypes.TelemetryFieldKey `json:"parseFrom" required:"true" description:"The field to parse; with an empty name, the whole context."`
	ParseTo          telemetrytypes.TelemetryFieldKey `json:"parseTo" required:"true" description:"The field the parsed keys are written under; with an empty name, the whole context."`
	EnableFlattening bool                             `json:"enableFlattening" required:"true" description:"Flattens nested objects into dotted keys."`
	EnablePaths      bool                             `json:"enablePaths" required:"true" description:"With flattening, names each key by its full path."`
	PathPrefix       string                           `json:"pathPrefix" required:"true" description:"With flattening and paths, a prefix for every key. Empty for none."`
	Mapping          JSONMapping                      `json:"mapping" required:"true" description:"Well-known fields (host, service, environment, severity, trace_id, span_id, trace_flags, message) and the JSON keys they are read from, in priority order."`
}

func (spec JSONSpec) Validate() error {
	if err := validateFieldOrContext("parseFrom", spec.ParseFrom); err != nil {
		return err
	}
	if err := validateFieldOrContext("parseTo", spec.ParseTo); err != nil {
		return err
	}

	return withPath("mapping", spec.Mapping.Validate())
}

type operatorJSON struct {
	Kind string   `json:"kind" required:"true" enum:"json" description:"The kind of operator."`
	Spec JSONSpec `json:"spec" required:"true" description:"Parses a JSON string field into fields."`
}

func (operatorJSON) operatorKind() OperatorKind {
	return OperatorKindJSON
}

func (operatorJSON) schemaName() string {
	return "LogpipelinetypesOperatorJSON"
}

func (operatorJSON) newSpec() OperatorSpec {
	return &JSONSpec{}
}
