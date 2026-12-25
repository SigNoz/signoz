package logpipelinetypes

import (
	"fmt"
	"maps"
	"slices"
	"strconv"
	"strings"

	signozstanzahelper "github.com/SigNoz/signoz-otel-collector/processor/signozlogspipelineprocessor/stanza/operator/helper"
	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
)

var jsonMappingKeys = []string{"host", "service", "environment", "severity", "trace_id", "span_id", "trace_flags", "message"}

var (
	jsonMappingOrder   = []string{"host", "service", "trace_id", "span_id", "trace_flags", "severity", "environment", "message"}
	jsonMappingTargets = map[string]string{
		"host":        `resource["host.name"]`,
		"service":     `resource["service.name"]`,
		"environment": `resource["deployment.environment.name"]`,
		"message":     "body",
	}
)

type JSONSpec struct {
	ParseFrom        telemetrytypes.TelemetryFieldKey `json:"parseFrom" required:"true" description:"The field to parse; with an empty name, the whole context."`
	ParseTo          telemetrytypes.TelemetryFieldKey `json:"parseTo" required:"true" description:"The field the parsed keys are written under; with an empty name, the whole context."`
	EnableFlattening bool                             `json:"enableFlattening" required:"true" description:"Flattens nested objects into dotted keys."`
	EnablePaths      bool                             `json:"enablePaths" required:"true" description:"With flattening, names each key by its full path."`
	PathPrefix       string                           `json:"pathPrefix" required:"true" description:"With flattening and paths, a prefix for every key. Empty for none."`
	Mapping          JSONMapping                      `json:"mapping" required:"true" description:"Well-known fields (host, service, environment, severity, trace_id, span_id, trace_flags, message) and the JSON keys they are read from, in priority order."`
}

// JSONMapping maps a well-known field to the JSON keys it is read from, in priority order.
type JSONMapping map[string][]string

func (spec JSONSpec) Validate() error {
	if err := validateFieldOrContext("parseFrom", spec.ParseFrom); err != nil {
		return err
	}
	if err := validateFieldOrContext("parseTo", spec.ParseTo); err != nil {
		return err
	}

	if err := spec.Mapping.Validate(); err != nil {
		return errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "mapping: %s", err.Error())
	}

	return nil
}

func (mapping JSONMapping) Validate() error {
	if mapping == nil {
		return errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "is required")
	}

	for _, key := range slices.Sorted(maps.Keys(mapping)) {
		if !slices.Contains(jsonMappingKeys, key) {
			return errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "%q is not a mapping key; use one of %s", key, strings.Join(jsonMappingKeys, ", "))
		}
	}

	return nil
}

func (spec JSONSpec) Compile(id string, compileContext CompileContext) ([]StanzaOperator, error) {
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
