package telemetrymetercollector

import (
	"testing"

	"github.com/stretchr/testify/require"

	"github.com/SigNoz/signoz/pkg/types/retentiontypes"
	"github.com/SigNoz/signoz/pkg/types/zeustypes"
)

func TestBuildQuery(t *testing.T) {
	segment := retentiontypes.NewRetentionPolicySegment(1764720000000, 1764806400000, nil, 15)

	tests := []struct {
		name      string
		meterName string
		wantQuery string
		wantArgs  []any
	}{
		{
			name:      "log_size_reads_meter_samples",
			meterName: zeustypes.MeterLogSize.String(),
			wantQuery: "SELECT toInt32(15) AS retention_days, toInt64(ifNull(sum(value), 0)) AS value FROM signoz_meter.distributed_samples WHERE metric_name IN (?) AND unix_milli >= ? AND unix_milli < ? GROUP BY retention_days",
			wantArgs:  []any{"signoz.meter.log.size", int64(1764720000000), int64(1764806400000)},
		},
		{
			name:      "datapoint_count_adds_the_condensed_datapoint_count",
			meterName: zeustypes.MeterDatapointCount.String(),
			wantQuery: "SELECT toInt32(15) AS retention_days, toInt64(ifNull(sum(value), 0)) AS value FROM (SELECT temporality, metric_name, description, unit, type, is_monotonic, labels, fingerprint, unix_milli, value FROM signoz_meter.distributed_samples UNION ALL SELECT temporality, metric_name, description, unit, type, is_monotonic, labels, fingerprint, unix_milli, value FROM signoz_meter.condensed_samples(start_ms = ?, end_ms = ?)) WHERE metric_name IN (?, ?) AND unix_milli >= ? AND unix_milli < ? GROUP BY retention_days",
			wantArgs:  []any{int64(1764720000000), int64(1764806400000), "signoz.meter.metric.datapoint.count", "signoz.meter.metric.datapoint.condensed.count", int64(1764720000000), int64(1764806400000)},
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			query, args, err := buildQuery(tt.meterName, segment)
			require.NoError(t, err)
			require.Equal(t, tt.wantQuery, query)
			require.Equal(t, tt.wantArgs, args)
		})
	}
}
