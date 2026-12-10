package telemetrymetercollector

import (
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/SigNoz/signoz/pkg/types/retentiontypes"
	"github.com/SigNoz/signoz/pkg/types/zeustypes"
)

func TestBuildQuery(t *testing.T) {
	segment := retentiontypes.NewRetentionPolicySegment(1764720000000, 1764806400000, nil, 15)

	testCases := []struct {
		name      string
		meterName string
		wantQuery string
		wantArgs  []any
	}{
		{
			name:      "LogSize_ReadsMeterSamples",
			meterName: zeustypes.MeterLogSize.String(),
			wantQuery: "SELECT toInt32(15) AS retention_days, toInt64(ifNull(sum(value), 0)) AS value FROM signoz_meter.distributed_samples WHERE metric_name IN (?) AND unix_milli >= ? AND unix_milli < ? GROUP BY retention_days",
			wantArgs:  []any{"signoz.meter.log.size", int64(1764720000000), int64(1764806400000)},
		},
		{
			name:      "DatapointCount_AddsCondensedDatapointCount",
			meterName: zeustypes.MeterDatapointCount.String(),
			wantQuery: "SELECT toInt32(15) AS retention_days, toInt64(ifNull(sum(value), 0)) AS value FROM (SELECT temporality, metric_name, description, unit, type, is_monotonic, labels, fingerprint, unix_milli, value FROM signoz_meter.distributed_samples UNION ALL SELECT temporality, metric_name, description, unit, type, is_monotonic, labels, fingerprint, unix_milli, value FROM signoz_meter.condensed_samples(start_ms = ?, end_ms = ?)) WHERE metric_name IN (?, ?) AND unix_milli >= ? AND unix_milli < ? GROUP BY retention_days",
			wantArgs:  []any{int64(1764720000000), int64(1764806400000), "signoz.meter.metric.datapoint.count", "signoz.meter.metric.datapoint.condensed.count", int64(1764720000000), int64(1764806400000)},
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			query, args, err := buildQuery(testCase.meterName, segment)
			require.NoError(t, err)
			assert.Equal(t, testCase.wantQuery, query)
			assert.Equal(t, testCase.wantArgs, args)
		})
	}
}
