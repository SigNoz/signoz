package metertelemetryschema

import (
	"fmt"
	"slices"

	"github.com/huandu/go-sqlbuilder"
)

// reducedSamplesViewName is a parameterized view, created by the schema
// migrator, with the hourly count of reduced data points. They are indexed
// but not in the meter samples.
const reducedSamplesViewName = "reduced_samples"

// ReducedDatapointCountName is the metric name of the rows in
// reduced_samples. It is billed as part of the indexed data point meter.
const ReducedDatapointCountName = "signoz.meter.metric.datapoint.reduced.count"

const (
	samplesColumns    = "temporality, metric_name, description, unit, type, is_monotonic, labels, fingerprint, unix_milli, value"
	samplesAggColumns = "temporality, metric_name, description, unit, type, is_monotonic, labels, fingerprint, unix_milli, last, min, max, sum, count"
	reducedAsAggRows  = "temporality, metric_name, description, unit, type, is_monotonic, labels, fingerprint, unix_milli, value AS last, value AS min, value AS max, value AS sum, toUInt64(1) AS count"
)

// SamplesSource returns what to select the samples of metricNames from in
// [startMs, endMs). The reduced data point count is not in the meter
// samples, so for it reduced_samples is added to them.
func SamplesSource[T int64 | uint64](sb *sqlbuilder.SelectBuilder, table string, startMs, endMs T, metricNames ...string) string {
	source := DBName + "." + table
	if !slices.Contains(metricNames, ReducedDatapointCountName) {
		return source
	}

	columns, reducedColumns := samplesColumns, samplesColumns
	if table == SamplesAgg1dTableName {
		columns, reducedColumns = samplesAggColumns, reducedAsAggRows
	}

	return fmt.Sprintf(
		"(SELECT %s FROM %s UNION ALL SELECT %s FROM %s.%s(start_ms = %s, end_ms = %s))",
		columns, source,
		reducedColumns, DBName, reducedSamplesViewName, sb.Var(startMs), sb.Var(endMs),
	)
}
