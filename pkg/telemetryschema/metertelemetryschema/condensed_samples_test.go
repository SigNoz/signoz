package metertelemetryschema

import (
	"testing"

	"github.com/huandu/go-sqlbuilder"
	"github.com/stretchr/testify/assert"
)

func TestSamplesSource(t *testing.T) {
	testCases := []struct {
		name       string
		table      string
		metricName string
		wantSource string
		wantArgs   []any
	}{
		{
			name:       "OtherMeter_ReadsTable",
			table:      SamplesTableName,
			metricName: "signoz.meter.log.size",
			wantSource: "signoz_meter.distributed_samples",
			wantArgs:   nil,
		},
		{
			name:       "DatapointCount_ReadsTable",
			table:      SamplesTableName,
			metricName: "signoz.meter.metric.datapoint.count",
			wantSource: "signoz_meter.distributed_samples",
			wantArgs:   nil,
		},
		{
			name:       "CondensedDatapointCount_AddsCondensedSamples",
			table:      SamplesTableName,
			metricName: CondensedDatapointCountName,
			wantSource: "(SELECT temporality, metric_name, description, unit, type, is_monotonic, labels, fingerprint, unix_milli, value FROM signoz_meter.distributed_samples UNION ALL SELECT temporality, metric_name, description, unit, type, is_monotonic, labels, fingerprint, unix_milli, value FROM signoz_meter.condensed_samples(start_ms = ?, end_ms = ?))",
			wantArgs:   []any{int64(1000), int64(2000)},
		},
		{
			name:       "CondensedDatapointCount_DailyTable_MapsValueToEachAggregate",
			table:      SamplesAgg1dTableName,
			metricName: CondensedDatapointCountName,
			wantSource: "(SELECT temporality, metric_name, description, unit, type, is_monotonic, labels, fingerprint, unix_milli, last, min, max, sum, count FROM signoz_meter.distributed_samples_agg_1d UNION ALL SELECT temporality, metric_name, description, unit, type, is_monotonic, labels, fingerprint, unix_milli, value AS last, value AS min, value AS max, value AS sum, toUInt64(1) AS count FROM signoz_meter.condensed_samples(start_ms = ?, end_ms = ?))",
			wantArgs:   []any{int64(1000), int64(2000)},
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			sb := sqlbuilder.NewSelectBuilder()
			sb.Select("1").From(SamplesSource(sb, testCase.table, int64(1000), int64(2000), testCase.metricName))
			query, args := sb.BuildWithFlavor(sqlbuilder.ClickHouse)
			assert.Equal(t, "SELECT 1 FROM "+testCase.wantSource, query)
			assert.Equal(t, testCase.wantArgs, args)
		})
	}
}
