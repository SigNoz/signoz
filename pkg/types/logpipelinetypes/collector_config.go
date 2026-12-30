package logpipelinetypes

import (
	"context"
	"slices"

	_ "github.com/SigNoz/signoz-otel-collector/pkg/parser/grok" // registers grok_parser
	"github.com/SigNoz/signoz-otel-collector/processor/signozlogspipelineprocessor"
	"github.com/SigNoz/signoz/pkg/errors"
	"go.opentelemetry.io/collector/confmap"
	"go.opentelemetry.io/collector/consumer/consumertest"
	"go.opentelemetry.io/collector/processor/processortest"
	"gopkg.in/yaml.v3"
)

const ProcessorNamePrefix = "signozlogspipeline/pipeline_"

// CollectorConfig is the part of a collector config that pipelines make.
type CollectorConfig struct {
	// Processors are in the order they run.
	Processors []CollectorProcessor
}

// NewCollectorConfig compiles pipelines, whatever their state, in the order given,
// and checks that a collector can load the result.
func NewCollectorConfig(ctx context.Context, pipelines []*LogPipeline) (*CollectorConfig, error) {
	config := &CollectorConfig{Processors: []CollectorProcessor{}}

	for _, pipeline := range pipelines {
		operators, err := pipeline.ToStanzaOperator()
		if err != nil {
			return nil, errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "pipeline %q: %s", pipeline.Name, err.Error())
		}
		if operators == nil {
			continue
		}

		config.Processors = append(config.Processors, CollectorProcessor{Name: ProcessorNamePrefix + pipeline.Name, Operators: operators})
	}

	if err := config.validate(ctx); err != nil {
		return nil, err
	}

	return config, nil
}

// YAML is deterministic: the same config always gives the same bytes.
func (config *CollectorConfig) YAML() ([]byte, error) {
	var document struct {
		Processors map[string]CollectorProcessor `yaml:"processors"`
		Service    struct {
			Pipelines struct {
				Logs struct {
					Processors []string `yaml:"processors"`
				} `yaml:"logs"`
			} `yaml:"pipelines"`
		} `yaml:"service"`
	}

	document.Processors = make(map[string]CollectorProcessor, len(config.Processors))
	document.Service.Pipelines.Logs.Processors = make([]string, len(config.Processors))
	for idx, processor := range config.Processors {
		document.Processors[processor.Name] = processor
		document.Service.Pipelines.Logs.Processors[idx] = processor.Name
	}

	return yaml.Marshal(&document)
}

// validate builds every processor the way a collector does on load, without
// starting it.
func (config *CollectorConfig) validate(ctx context.Context) error {
	for _, processor := range config.Processors {
		if err := processor.load(ctx); err != nil {
			return errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "processor %q does not load: %s", processor.Name, err.Error())
		}
	}

	return nil
}

func (processor CollectorProcessor) load(ctx context.Context) error {
	// The pinned collector cannot read route filters yet, so an expr that loads
	// stands in for each.
	operators := slices.Clone(processor.Operators)
	for idx, operator := range operators {
		router, ok := operator.(*RouterStanza)
		if !ok {
			continue
		}

		loadable := &RouterStanza{StanzaBase: router.StanzaBase, Routes: slices.Clone(router.Routes), Default: router.Default}
		for routeIdx := range loadable.Routes {
			if loadable.Routes[routeIdx].Filter != "" {
				loadable.Routes[routeIdx].Expr, loadable.Routes[routeIdx].Filter = "true", ""
			}
		}
		operators[idx] = loadable
	}

	// The collector reads YAML into a string map before decoding components.
	data, err := yaml.Marshal(CollectorProcessor{Operators: operators})
	if err != nil {
		return err
	}

	var raw map[string]any
	if err := yaml.Unmarshal(data, &raw); err != nil {
		return err
	}

	factory := signozlogspipelineprocessor.NewFactory()
	processorConfig := factory.CreateDefaultConfig()
	if err := confmap.NewFromStringMap(raw).Unmarshal(processorConfig); err != nil {
		return err
	}
	if err := processorConfig.(*signozlogspipelineprocessor.Config).Validate(); err != nil {
		return err
	}

	_, err = factory.CreateLogs(ctx, processortest.NewNopSettings(factory.Type()), processorConfig, consumertest.NewNop())
	return err
}
