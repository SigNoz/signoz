package telemetrytypes

import (
	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/types/coretypes"
)

func FieldsResources(ec coretypes.ExtractorContext) ([]coretypes.ResourceWithID, error) {
	params := ec.Request.URL.Query()
	signalText := params.Get("signal")

	if signalText == "" {
		return []coretypes.ResourceWithID{
			{Resource: coretypes.ResourceMetaResourceLogsField},
			{Resource: coretypes.ResourceMetaResourceTracesField},
			{Resource: coretypes.ResourceMetaResourceMetricsField},
		}, nil
	}

	signal, ok := SignalFromText(signalText)
	if !ok {
		return nil, errors.NewInvalidInputf(errors.CodeInvalidInput, "invalid signal: %s", signalText)
	}

	return []coretypes.ResourceWithID{{Resource: fieldResource(signal, params.Get("source"))}}, nil
}

func fieldResource(signal Signal, source string) coretypes.Resource {
	switch signal {
	case SignalLogs:
		if source == SourceAudit.StringValue() {
			return coretypes.ResourceMetaResourceAuditLogsField
		}
		return coretypes.ResourceMetaResourceLogsField
	case SignalMetrics:
		if source == SourceMeter.StringValue() {
			return coretypes.ResourceMetaResourceMeterMetricsField
		}
		return coretypes.ResourceMetaResourceMetricsField
	default:
		return coretypes.ResourceMetaResourceTracesField
	}
}
