package impllogpipeline

import (
	"context"

	_ "github.com/SigNoz/signoz-otel-collector/pkg/parser/grok"
	"github.com/SigNoz/signoz-otel-collector/processor/signozlogspipelineprocessor"
	"go.opentelemetry.io/collector/confmap"
	"go.opentelemetry.io/collector/consumer/consumertest"
	"go.opentelemetry.io/collector/processor/processortest"
	"gopkg.in/yaml.v3"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/types/logpipelinetypes"
	"github.com/SigNoz/signoz/pkg/types/pipelinetypes"
)

// validateCollectorConfig builds every processor of config the way a collector
// does on load, without starting it.
func validateCollectorConfig(ctx context.Context, config *logpipelinetypes.CollectorConfig) error {
	for _, name := range config.ProcessorNames {
		if err := validateProcessor(ctx, config.Processors[name]); err != nil {
			return errors.NewInvalidInputf(logpipelinetypes.ErrCodeLogPipelineInvalidInput, "processor %q does not load: %s", name, err.Error())
		}
	}

	return nil
}

func validateProcessor(ctx context.Context, processor pipelinetypes.Processor) error {
	// The collector reads YAML into a string map before decoding components.
	data, err := yaml.Marshal(processor)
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
