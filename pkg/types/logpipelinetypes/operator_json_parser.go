package logpipelinetypes

import (
	"fmt"
	"strconv"

	signozstanzahelper "github.com/SigNoz/signoz-otel-collector/processor/signozlogspipelineprocessor/stanza/operator/helper"

	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
)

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

func (spec JSONParserSpec) Compile(id string, compileContext CompileContext) ([]StanzaOperator, error) {
	parseTo := stanzaField(spec.ParseTo)
	parser := StanzaOperator{
		Type:             "json_parser",
		ID:               id,
		ParseFrom:        stanzaField(spec.ParseFrom),
		ParseTo:          parseTo,
		OnError:          signozstanzahelper.SendOnErrorQuiet,
		EnableFlattening: spec.EnableFlattening,
		EnablePaths:      spec.EnablePaths,
		PathPrefix:       spec.PathPrefix,
	}
	if spec.EnableFlattening {
		parser.MaxFlatteningDepth = compileContext.MaxFlatteningDepth
	}

	operators := []StanzaOperator{parser}
	// The keys of a mapping go in reverse so the first key present is applied last and wins.
	for _, mappingKey := range jsonMappingOrder {
		keys := spec.Mapping[mappingKey]
		for idx := len(keys) - 1; idx >= 0; idx-- {
			from := parseTo + "[" + strconv.Quote(keys[idx]) + "]"
			helper, err := jsonMappingOperator(mappingKey, fmt.Sprintf("%s-%s-%d", id, mappingKey, idx), from)
			if err != nil {
				return nil, withPath("mapping", err)
			}
			operators = append(operators, helper)
		}
	}

	return operators, nil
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

func jsonMappingOperator(mappingKey string, id string, from string) (StanzaOperator, error) {
	operator := StanzaOperator{ID: id, OnError: signozstanzahelper.SendOnErrorQuiet}

	switch mappingKey {
	case "trace_id":
		operator.Type = "trace_parser"
		operator.TraceID = &StanzaParseFrom{ParseFrom: from}
		return operator, nil
	case "span_id":
		operator.Type = "trace_parser"
		operator.SpanID = &StanzaParseFrom{ParseFrom: from}
		return operator, nil
	case "trace_flags":
		operator.Type = "trace_parser"
		operator.TraceFlags = &StanzaParseFrom{ParseFrom: from}
		return operator, nil
	case "severity":
		condition, err := severityParserCondition(from)
		if err != nil {
			return operator, err
		}
		operator.Type = "severity_parser"
		operator.ParseFrom = from
		operator.Mapping = DefaultSeverityMapping
		operator.If = condition
		return operator, nil
	}

	check, err := notNilCheck(from)
	if err != nil {
		return operator, err
	}
	operator.Type = "move"
	operator.From = from
	operator.To = jsonMappingTargets[mappingKey]
	operator.If = check

	return operator, nil
}
