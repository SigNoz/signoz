package logpipelinetypes

import (
	"github.com/SigNoz/signoz/pkg/errors"
	"regexp"
	"strconv"
	"strings"

	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
)

const (
	routerOperatorID = "router_signoz"
	noopOperatorID   = "noop"
)

var operatorIDDisallowedChars = regexp.MustCompile("[^a-z0-9]+")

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

	ids := pipeline.operatorIDs()
	operators := []StanzaOperator{}
	for idx, operator := range pipeline.Spec.Operators {
		if operator.Enabled == nil || !*operator.Enabled {
			continue
		}

		spec, ok := operator.Config.Spec.(OperatorSpec)
		if !ok {
			return nil, errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "spec.operators[%d].config.spec: is not a %s spec", idx, operator.Config.Kind.StringValue())
		}

		compiled, err := spec.Compile(ids[idx], compileContext)
		if err != nil {
			return nil, errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "spec.operators[%d].config.spec.%s", idx, err.Error())
		}
		operators = append(operators, compiled...)
	}
	if len(operators) == 0 {
		return nil, nil
	}

	for idx := 1; idx < len(operators); idx++ {
		operators[idx-1].Output = operators[idx].ID
	}

	router := StanzaOperator{
		Type:    "router",
		ID:      routerOperatorID,
		Routes:  []StanzaRoute{{Output: operators[0].ID, Filter: pipeline.Filter}},
		Default: noopOperatorID,
	}
	// The noop is the router's default so that logs the filter skips are not dropped.
	noop := StanzaOperator{Type: noopOperatorID, ID: noopOperatorID}

	return append(append([]StanzaOperator{router}, operators...), noop), nil
}

// operatorIDs derives an id for every operator. The position keeps ids unique
// even when names give the same slug, or none.
func (pipeline *LogPipeline) operatorIDs() []string {
	ids := make([]string, len(pipeline.Spec.Operators))
	for idx, operator := range pipeline.Spec.Operators {
		ids[idx] = pipeline.Name + "-" + strconv.Itoa(idx)
		if slug := strings.Trim(operatorIDDisallowedChars.ReplaceAllString(strings.ToLower(operator.Name), "-"), "-"); slug != "" {
			ids[idx] += "-" + slug
		}
	}

	return ids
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
