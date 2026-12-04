package metertelemetryschema

import (
	"testing"

	"github.com/huandu/go-sqlbuilder"
	"github.com/stretchr/testify/require"
)

func TestSamplesSource(t *testing.T) {
	tests := []struct {
		name       string
		table      string
		metricName string
		wantSource string
		wantArgs   []any
	}{
		{
			name:       "other_meters_read_the_table",
			table:      SamplesTableName,
			metricName: "signoz.meter.log.size",
			wantSource: "signoz_meter.distributed_samples",
			wantArgs:   nil,
		},
		{
			name:       "indexed_datapoint_count_reads_the_table",
			table:      SamplesTableName,
			metricName: "signoz.meter.metric.datapoint.count",
			wantSource: "signoz_meter.distributed_samples",
			wantArgs:   nil,
		},
		{
			name:       "condensed_datapoint_count_adds_condensed_samples",
			table:      SamplesTableName,
			metricName: CondensedDatapointCountName,
			wantSource: "(SELECT temporality, metric_name, description, unit, type, is_monotonic, labels, fingerprint, unix_milli, value FROM signoz_meter.distributed_samples UNION ALL SELECT temporality, metric_name, description, unit, type, is_monotonic, labels, fingerprint, unix_milli, value FROM signoz_meter.condensed_samples(start_ms = ?, end_ms = ?))",
			wantArgs:   []any{int64(1000), int64(2000)},
		},
		{
			name:       "condensed_datapoint_count_on_the_daily_table_maps_value_to_each_aggregate",
			table:      SamplesAgg1dTableName,
			metricName: CondensedDatapointCountName,
			wantSource: "(SELECT temporality, metric_name, description, unit, type, is_monotonic, labels, fingerprint, unix_milli, last, min, max, sum, count FROM signoz_meter.distributed_samples_agg_1d UNION ALL SELECT temporality, metric_name, description, unit, type, is_monotonic, labels, fingerprint, unix_milli, value AS last, value AS min, value AS max, value AS sum, toUInt64(1) AS count FROM signoz_meter.condensed_samples(start_ms = ?, end_ms = ?))",
			wantArgs:   []any{int64(1000), int64(2000)},
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			sb := sqlbuilder.NewSelectBuilder()
			sb.Select("1").From(SamplesSource(sb, tt.table, int64(1000), int64(2000), tt.metricName))
			query, args := sb.BuildWithFlavor(sqlbuilder.ClickHouse)
			require.Equal(t, "SELECT 1 FROM "+tt.wantSource, query)
			require.Equal(t, tt.wantArgs, args)
		})
	}
}
