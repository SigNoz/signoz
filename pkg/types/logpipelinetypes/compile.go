package logpipelinetypes

import (
	"regexp"
	"strconv"
	"strings"

	signozstanzahelper "github.com/SigNoz/signoz-otel-collector/processor/signozlogspipelineprocessor/stanza/operator/helper"
	"gopkg.in/yaml.v3"

	"github.com/SigNoz/signoz/pkg/types/pipelinetypes"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
)

const (
	ProcessorNamePrefix = "signozlogspipeline/pipeline_"

	routerOperatorID = "router_signoz"
	noopOperatorID   = "noop"
)

var operatorIDDisallowedChars = regexp.MustCompile("[^a-z0-9]+")

type CompileContext struct {
	// MaxFlatteningDepth bounds json_parser flattening.
	MaxFlatteningDepth int
}

// CollectorConfig is the part of a collector config the enabled pipelines make.
type CollectorConfig struct {
	Processors     map[string]pipelinetypes.Processor
	ProcessorNames []string
}

// NewCollectorConfig compiles the enabled pipelines, in the order given.
func NewCollectorConfig(pipelines []*LogPipeline, compileContext CompileContext) (*CollectorConfig, error) {
	config := &CollectorConfig{Processors: map[string]pipelinetypes.Processor{}, ProcessorNames: []string{}}

	for _, pipeline := range pipelines {
		if pipeline.State != StateEnabled {
			continue
		}

		operators, err := pipeline.Compile(compileContext)
		if err != nil {
			return nil, newInvalidInputf("pipeline %q: %s", pipeline.Name, err.Error())
		}
		if operators == nil {
			continue
		}

		name := pipeline.ProcessorName()
		config.Processors[name] = pipelinetypes.Processor{Operators: operators}
		config.ProcessorNames = append(config.ProcessorNames, name)
	}

	return config, nil
}

// YAML is deterministic: the same config always gives the same bytes.
func (config *CollectorConfig) YAML() ([]byte, error) {
	var document struct {
		Processors map[string]pipelinetypes.Processor `yaml:"processors"`
		Service    struct {
			Pipelines struct {
				Logs struct {
					Processors []string `yaml:"processors"`
				} `yaml:"logs"`
			} `yaml:"pipelines"`
		} `yaml:"service"`
	}
	document.Processors = config.Processors
	document.Service.Pipelines.Logs.Processors = config.ProcessorNames

	return yaml.Marshal(&document)
}

func (pipeline *LogPipeline) ProcessorName() string {
	return ProcessorNamePrefix + pipeline.Name
}

// Compile returns the stanza operators of the pipeline, or nil when none of its
// operators is enabled. It compiles the pipeline whatever its state.
func (pipeline *LogPipeline) Compile(compileContext CompileContext) ([]pipelinetypes.PipelineOperator, error) {
	ids, err := pipeline.operatorIDs()
	if err != nil {
		return nil, err
	}

	filter, err := compileFilter(pipeline.Filter)
	if err != nil {
		return nil, err
	}

	operators := []pipelinetypes.PipelineOperator{}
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

	router := pipelinetypes.PipelineOperator{
		Type:    "router",
		ID:      routerOperatorID,
		Routes:  &[]pipelinetypes.Route{{Output: operators[0].ID, Expr: filter}},
		Default: noopOperatorID,
	}
	// The noop is the router's default so that logs the filter skips are not dropped.
	noop := pipelinetypes.PipelineOperator{Type: noopOperatorID, ID: noopOperatorID}

	return append(append([]pipelinetypes.PipelineOperator{router}, operators...), noop), nil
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

// compileFilter turns a stored filter into the router's expression. The filter is
// stored as expr-lang for now, so it is only checked.
func compileFilter(filter string) (string, error) {
	if _, _, _, err := signozstanzahelper.ExprCompileBool(filter); err != nil {
		return "", newInvalidInputf("filter: %s", err.Error())
	}

	return filter, nil
}

// stanzaField addresses field the way stanza operators and their expressions do.
func stanzaField(field telemetrytypes.TelemetryFieldKey) string {
	switch field.FieldContext {
	case telemetrytypes.FieldContextResource:
		return mapField("resource", field.Name)
	case telemetrytypes.FieldContextAttribute:
		return mapField("attributes", field.Name)
	default:
		if field.Name == "" {
			return "body"
		}
		return "body." + field.Name
	}
}

func mapField(context string, name string) string {
	if name == "" {
		return context
	}

	return context + "[" + strconv.Quote(name) + "]"
}

func compileFieldTransfer(operatorType string, id string, from telemetrytypes.TelemetryFieldKey, to telemetrytypes.TelemetryFieldKey) ([]pipelinetypes.PipelineOperator, error) {
	fromField := stanzaField(from)
	check, err := notNilCheck(fromField)
	if err != nil {
		return nil, withPath("from", err)
	}

	return []pipelinetypes.PipelineOperator{{Type: operatorType, ID: id, From: fromField, To: stanzaField(to), If: check}}, nil
}
