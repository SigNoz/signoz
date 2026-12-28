package telemetrytypes

import (
	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/types/coretypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

func FieldsResources(ec coretypes.ExtractorContext) ([]coretypes.ResourceWithID, error) {
	params := ec.Request.URL.Query()
	signal := Signal{valuer.NewString(params.Get("signal"))}
	source := Source{valuer.NewString(params.Get("source"))}

	switch signal {
	case SignalUnspecified:
		return []coretypes.ResourceWithID{
			{Resource: coretypes.ResourceMetaResourceLogsField},
			{Resource: coretypes.ResourceMetaResourceTracesField},
			{Resource: coretypes.ResourceMetaResourceMetricsField},
		}, nil
	case SignalLogs:
		if source == SourceAudit {
			return []coretypes.ResourceWithID{{Resource: coretypes.ResourceMetaResourceAuditLogsField}}, nil
		}
		return []coretypes.ResourceWithID{{Resource: coretypes.ResourceMetaResourceLogsField}}, nil
	case SignalTraces:
		return []coretypes.ResourceWithID{{Resource: coretypes.ResourceMetaResourceTracesField}}, nil
	case SignalMetrics:
		if source == SourceMeter {
			return []coretypes.ResourceWithID{{Resource: coretypes.ResourceMetaResourceMeterMetricsField}}, nil
		}
		return []coretypes.ResourceWithID{{Resource: coretypes.ResourceMetaResourceMetricsField}}, nil
	default:
		return nil, errors.NewInvalidInputf(errors.CodeInvalidInput, "invalid signal: %s", signal.StringValue())
	}
}
