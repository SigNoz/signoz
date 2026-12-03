package metertelemetryschema

import (
	"fmt"

	"github.com/huandu/go-sqlbuilder"

	"github.com/SigNoz/signoz/pkg/types/zeustypes"
)

// CondensedSamplesViewName is a parameterized view, created by the schema
// migrator, with the hourly count of data points that reduction rules condense
// into one. They are indexed but not in the meter samples.
const CondensedSamplesViewName = "condensed_samples"

const (
	samplesColumns     = "temporality, metric_name, description, unit, type, is_monotonic, labels, fingerprint, unix_milli, value"
	samplesAggColumns  = "temporality, metric_name, description, unit, type, is_monotonic, labels, fingerprint, unix_milli, last, min, max, sum, count"
	condensedAsAggRows = "temporality, metric_name, description, unit, type, is_monotonic, labels, fingerprint, unix_milli, value AS last, value AS min, value AS max, value AS sum, toUInt64(1) AS count"
)

// SamplesSource returns what to select the samples of metricName from in
// [startMs, endMs). For the indexed data point meter it adds the condensed
// data points to the meter samples.
func SamplesSource[T int64 | uint64](sb *sqlbuilder.SelectBuilder, table string, metricName string, startMs, endMs T) string {
	source := DBName + "." + table
	if metricName != zeustypes.MeterDatapointCount.String() {
		return source
	}

	columns, condensedColumns := samplesColumns, samplesColumns
	if table == SamplesAgg1dTableName {
		columns, condensedColumns = samplesAggColumns, condensedAsAggRows
	}

	return fmt.Sprintf(
		"(SELECT %s FROM %s UNION ALL SELECT %s FROM %s.%s(start_ms = %s, end_ms = %s))",
		columns, source,
		condensedColumns, DBName, CondensedSamplesViewName, sb.Var(startMs), sb.Var(endMs),
	)
}
