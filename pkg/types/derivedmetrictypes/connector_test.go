package derivedmetrictypes

import (
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
)

func TestConnectorConfigGenerateCollectorConfig(t *testing.T) {
	definitions := []*Definition{
		{
			Name:           "signoz.derived.checkout.duration",
			Description:    "Checkout server duration",
			Unit:           "ns",
			Signal:         telemetrytypes.SignalTraces,
			Aggregation:    Aggregation{Kind: AggregationKindHistogram, Spec: HistogramSpec{Attribute: "duration_nano", Buckets: []float64{1e6, 1e7}}},
			ResolvedLabels: LabelList{"resource.service.name", "attribute.http.route"},
			FilterProgram:  "kind_string == 'Server'",
			ValueProgram:   "duration_nano",
		},
		{
			Name:           "signoz.derived.payments.refunds",
			Description:    "Refunds over $5",
			Unit:           "$",
			Signal:         telemetrytypes.SignalLogs,
			Aggregation:    Aggregation{Kind: AggregationKindCount, Spec: CountSpec{}},
			ResolvedLabels: LabelList{},
			FilterProgram:  "lower(body) contains 'refund of $'",
			ValueProgram:   CountValueProgram,
		},
	}

	testCases := []struct {
		name                    string
		collectorConfig         string
		expectedCollectorConfig string
	}{
		{
			name: "ConnectorWired_ListsReplaced_DollarsEscaped",
			collectorConfig: `
receivers:
  otlp: {}
connectors:
  signoz_signal_to_metrics:
    spans: []
    logs: []
service:
  pipelines:
    traces:
      receivers: [otlp]
      exporters: [signoz_signal_to_metrics]
`,
			expectedCollectorConfig: `
receivers:
  otlp: {}
connectors:
  signoz_signal_to_metrics:
    spans:
      - name: signoz.derived.checkout.duration
        description: Checkout server duration
        unit: ns
        include_resource_attributes: [{key: service.name}]
        attributes: [{key: http.route, optional: true}]
        condition: kind_string == 'Server'
        histogram: {value: duration_nano, buckets: [1.0e+06, 1.0e+07]}
    logs:
      - name: signoz.derived.payments.refunds
        description: Refunds over $$5
        unit: $$
        include_resource_attributes: []
        attributes: []
        condition: lower(body) contains 'refund of $$'
        sum: {value: "1"}
service:
  pipelines:
    traces:
      receivers: [otlp]
      exporters: [signoz_signal_to_metrics]
`,
		},
		{
			name: "ConnectorNotWired_Unchanged",
			collectorConfig: `
receivers:
  otlp: {}
service:
  pipelines:
    traces:
      receivers: [otlp]
      exporters: [clickhousetraces]
`,
			expectedCollectorConfig: `
receivers:
  otlp: {}
service:
  pipelines:
    traces:
      receivers: [otlp]
      exporters: [clickhousetraces]
`,
		},
		{
			name:                    "EmptyConfig_Unchanged",
			collectorConfig:         "",
			expectedCollectorConfig: "",
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			collectorConfig, err := NewConnectorConfig(definitions).GenerateCollectorConfig([]byte(testCase.collectorConfig))
			require.NoError(t, err)
			assert.YAMLEq(t, testCase.expectedCollectorConfig, string(collectorConfig))
		})
	}
}
