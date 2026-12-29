package logpipelinetypes

import (
	"fmt"
	"strconv"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
)

const (
	routerOperatorID = "router_signoz"
	noopOperatorID   = "noop"
)

type CompileContext struct {
	// MaxFlatteningDepth bounds json_parser flattening.
	MaxFlatteningDepth int
}

// Compile returns the stanza operators of the pipeline, or nil when none of its
// operators is enabled. It compiles the pipeline whatever its state.
func (pipeline *LogPipeline) Compile(compileContext CompileContext) ([]StanzaOperator, error) {
	if err := validateFilter(pipeline.Filter); err != nil {
		return nil, err
	}

	operators := []StanzaOperator{}
	for idx, operator := range pipeline.Spec.Operators {
		if operator.Enabled == nil || !*operator.Enabled {
			continue
		}

		spec, ok := operator.Config.Spec.(OperatorSpec)
		if !ok {
			return nil, errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "spec.operators[%d].config.spec: is not a %s spec", idx, operator.Config.Kind.StringValue())
		}

		// The position keeps the ids of operators of one kind apart.
		id := fmt.Sprintf("%s-%d-%s", pipeline.Name, idx, operator.Config.Kind.StringValue())
		compiled, err := spec.Compile(id, compileContext)
		if err != nil {
			return nil, errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "spec.operators[%d].config.spec.%s", idx, err.Error())
		}
		operators = append(operators, compiled...)
	}
	if len(operators) == 0 {
		return nil, nil
	}

	for idx := 1; idx < len(operators); idx++ {
		operators[idx-1].setOutput(operators[idx].operatorID())
	}

	router := &StanzaRouter{
		StanzaBase: StanzaBase{Type: "router", ID: routerOperatorID},
		Routes:     []StanzaRoute{{Output: operators[0].operatorID(), Filter: pipeline.Filter}},
		Default:    noopOperatorID,
	}
	// The noop is the router's default so that logs the filter skips are not dropped.
	noop := &StanzaBase{Type: noopOperatorID, ID: noopOperatorID}

	return append(append([]StanzaOperator{router}, operators...), noop), nil
}

// stanzaField addresses field the way stanza operators and their expressions do.
func stanzaField(field telemetrytypes.TelemetryFieldKey) string {
	switch field.FieldContext {
	case telemetrytypes.FieldContextResource:
		if field.Name == "" {
			return "resource"
		}
		return "resource[" + strconv.Quote(field.Name) + "]"
	case telemetrytypes.FieldContextAttribute:
		if field.Name == "" {
			return "attributes"
		}
		return "attributes[" + strconv.Quote(field.Name) + "]"
	default:
		if field.Name == "" {
			return "body"
		}
		return "body." + field.Name
	}
}
