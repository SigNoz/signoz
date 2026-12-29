package logpipelinetypes

import (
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
	ids, err := pipeline.operatorIDs()
	if err != nil {
		return nil, err
	}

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
			return nil, newInvalidInputf("spec.operators[%d].config.spec: is not a %s spec", idx, operator.Config.Kind.StringValue())
		}

		compiled, err := spec.Compile(ids[idx], compileContext)
		if err != nil {
			return nil, newInvalidInputf("spec.operators[%d].config.spec.%s", idx, err.Error())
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

// operatorIDs derives an id for every operator, enabled or not, so that enabling
// one never makes ids collide.
func (pipeline *LogPipeline) operatorIDs() ([]string, error) {
	ids := make([]string, len(pipeline.Spec.Operators))
	seen := make(map[string]int, len(pipeline.Spec.Operators))

	for idx, operator := range pipeline.Spec.Operators {
		slug := strings.Trim(operatorIDDisallowedChars.ReplaceAllString(strings.ToLower(operator.Name), "-"), "-")
		if slug == "" {
			return nil, newInvalidInputf("spec.operators[%d].name: must contain a letter or a digit", idx)
		}

		id := pipeline.Name + "-" + slug
		if other, ok := seen[id]; ok {
			return nil, newInvalidInputf("spec.operators[%d].name: %q gives the same operator id as spec.operators[%d]", idx, operator.Name, other)
		}
		seen[id] = idx
		ids[idx] = id
	}

	return ids, nil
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

func compileFieldTransfer(operatorType string, id string, from telemetrytypes.TelemetryFieldKey, to telemetrytypes.TelemetryFieldKey) ([]StanzaOperator, error) {
	fromField := stanzaField(from)
	check, err := notNilCheck(fromField)
	if err != nil {
		return nil, withPath("from", err)
	}

	return []StanzaOperator{{Type: operatorType, ID: id, From: fromField, To: stanzaField(to), If: check}}, nil
}
