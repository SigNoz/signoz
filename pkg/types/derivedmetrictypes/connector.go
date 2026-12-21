package derivedmetrictypes

import (
	"bytes"
	"strings"

	"gopkg.in/yaml.v3"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/query-service/agentConf"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
)

const (
	AgentFeatureType agentConf.AgentFeatureType = "derived_metrics"

	// ConnectorName is the collector's signoz_signal_to_metrics connector,
	// which measures the definitions it is configured with.
	ConnectorName = "signoz_signal_to_metrics"
)

var (
	ErrCodeDerivedMetricInvalidCollectorConfig = errors.MustNewCode("derived_metric_invalid_collector_config")
)

// ConnectorConfig is the connector's config block: one entry per active
// definition, under the signal it measures.
type ConnectorConfig struct {
	Spans []ConnectorDefinition `yaml:"spans" json:"spans"`
	Logs  []ConnectorDefinition `yaml:"logs" json:"logs"`
}

type ConnectorDefinition struct {
	Name        string `yaml:"name" json:"name"`
	Description string `yaml:"description" json:"description"`
	Unit        string `yaml:"unit" json:"unit"`
	// IncludeResourceAttributes names exactly the resource attributes a point
	// carries; empty carries none.
	IncludeResourceAttributes []ConnectorAttribute `yaml:"include_resource_attributes" json:"include_resource_attributes"`
	Attributes                []ConnectorAttribute `yaml:"attributes" json:"attributes"`
	Condition                 string               `yaml:"condition" json:"condition"`
	Sum                       *ConnectorSum        `yaml:"sum,omitempty" json:"sum,omitempty"`
	Histogram                 *ConnectorHistogram  `yaml:"histogram,omitempty" json:"histogram,omitempty"`
}

type ConnectorAttribute struct {
	Key string `yaml:"key" json:"key"`
	// Optional keeps a span or log record that lacks the attribute.
	Optional bool `yaml:"optional,omitempty" json:"optional,omitempty"`
}

type ConnectorSum struct {
	Value string `yaml:"value" json:"value"`
}

type ConnectorHistogram struct {
	Value   string    `yaml:"value" json:"value"`
	Buckets []float64 `yaml:"buckets" json:"buckets"`
}

func NewConnectorConfig(definitions []*Definition) *ConnectorConfig {
	config := &ConnectorConfig{Spans: make([]ConnectorDefinition, 0), Logs: make([]ConnectorDefinition, 0)}
	for _, definition := range definitions {
		switch definition.Signal {
		case telemetrytypes.SignalTraces:
			config.Spans = append(config.Spans, definition.ToConnectorDefinition())
		case telemetrytypes.SignalLogs:
			config.Logs = append(config.Logs, definition.ToConnectorDefinition())
		}
	}
	return config
}

func (definition *Definition) ToConnectorDefinition() ConnectorDefinition {
	connectorDefinition := ConnectorDefinition{
		Name:                      definition.Name,
		Description:               definition.Description,
		Unit:                      definition.Unit,
		IncludeResourceAttributes: make([]ConnectorAttribute, 0),
		Attributes:                make([]ConnectorAttribute, 0),
		Condition:                 definition.FilterProgram,
	}

	for _, label := range definition.ResolvedLabels {
		if key, ok := strings.CutPrefix(label, telemetrytypes.FieldContextResource.StringValue()+"."); ok {
			connectorDefinition.IncludeResourceAttributes = append(connectorDefinition.IncludeResourceAttributes, ConnectorAttribute{Key: key})
			continue
		}
		// Optional, so a span or log record without the attribute is still measured.
		key := strings.TrimPrefix(label, telemetrytypes.FieldContextAttribute.StringValue()+".")
		connectorDefinition.Attributes = append(connectorDefinition.Attributes, ConnectorAttribute{Key: key, Optional: true})
	}

	if spec, ok := definition.Aggregation.Spec.(HistogramSpec); ok {
		connectorDefinition.Histogram = &ConnectorHistogram{Value: definition.ValueProgram, Buckets: spec.Buckets}
		return connectorDefinition
	}
	connectorDefinition.Sum = &ConnectorSum{Value: definition.ValueProgram}
	return connectorDefinition
}

// GenerateCollectorConfig replaces the connector's block in the collector
// config. A config without the block is returned as is: the collector does not
// have the connector wired, so it gets no definitions.
func (config *ConnectorConfig) GenerateCollectorConfig(currentConfYaml []byte) ([]byte, error) {
	if len(bytes.TrimSpace(currentConfYaml)) == 0 {
		return currentConfYaml, nil
	}

	var collectorConf map[string]any
	if err := yaml.Unmarshal(currentConfYaml, &collectorConf); err != nil {
		return nil, errors.Wrapf(err, errors.TypeInvalidInput, ErrCodeDerivedMetricInvalidCollectorConfig, "failed to unmarshal collector config")
	}
	connectors, _ := collectorConf["connectors"].(map[string]any)
	if _, ok := connectors[ConnectorName]; !ok {
		return currentConfYaml, nil
	}

	block, err := config.toEscapedBlock()
	if err != nil {
		return nil, err
	}
	connectors[ConnectorName] = block

	out, err := yaml.Marshal(collectorConf)
	if err != nil {
		return nil, errors.Wrapf(err, errors.TypeInternal, ErrCodeDerivedMetricInvalidCollectorConfig, "failed to marshal collector config")
	}
	return out, nil
}

// toEscapedBlock writes every $ as $$, so the collector does not read a $ in a
// program, a description or a unit as an environment variable.
func (config *ConnectorConfig) toEscapedBlock() (any, error) {
	serialized, err := yaml.Marshal(config)
	if err != nil {
		return nil, errors.Wrapf(err, errors.TypeInternal, ErrCodeDerivedMetricInvalidCollectorConfig, "failed to marshal %s config", ConnectorName)
	}

	var block any
	if err := yaml.Unmarshal([]byte(strings.ReplaceAll(string(serialized), "$", "$$")), &block); err != nil {
		return nil, errors.Wrapf(err, errors.TypeInternal, ErrCodeDerivedMetricInvalidCollectorConfig, "failed to unmarshal %s config", ConnectorName)
	}
	return block, nil
}
