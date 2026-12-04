package metertelemetryschema

import (
	"fmt"
	"slices"

	"github.com/huandu/go-sqlbuilder"
)

// CondensedSamplesViewName is a parameterized view, created by the schema
// migrator, with the hourly count of data points that reduction rules condense
// into one. They are indexed but not in the meter samples.
const CondensedSamplesViewName = "condensed_samples"

// CondensedDatapointCountName is the metric name of the rows in
// condensed_samples. It is billed as part of the indexed data point meter.
const CondensedDatapointCountName = "signoz.meter.metric.datapoint.condensed.count"

const (
	samplesColumns     = "temporality, metric_name, description, unit, type, is_monotonic, labels, fingerprint, unix_milli, value"
	samplesAggColumns  = "temporality, metric_name, description, unit, type, is_monotonic, labels, fingerprint, unix_milli, last, min, max, sum, count"
	condensedAsAggRows = "temporality, metric_name, description, unit, type, is_monotonic, labels, fingerprint, unix_milli, value AS last, value AS min, value AS max, value AS sum, toUInt64(1) AS count"
)

// SamplesSource returns what to select the samples of metricNames from in
// [startMs, endMs). The condensed data point count is not in the meter
// samples, so for it condensed_samples is added to them.
func SamplesSource[T int64 | uint64](sb *sqlbuilder.SelectBuilder, table string, startMs, endMs T, metricNames ...string) string {
	source := DBName + "." + table
	if !slices.Contains(metricNames, CondensedDatapointCountName) {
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
