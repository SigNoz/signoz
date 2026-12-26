package metricsstatementbuilder

import (
	"fmt"
	"time"

	"github.com/SigNoz/signoz/pkg/telemetryschema/metricstelemetryschema"
	"github.com/SigNoz/signoz/pkg/types/metrictypes"
	qbtypes "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
	"github.com/huandu/go-sqlbuilder"
)

// maxSampleArraysStep bounds how many raw samples share a time bucket. Arrays
// hold every sample, so with a longer step they need more memory than one group
// per bucket and save no time.
const maxSampleArraysStep = time.Minute

const (
	// sampleArraysPointsTmpl is the largest value of each time bucket, in time
	// order. NaN sorts first so that a number in the same bucket wins, and
	// arrayFilter keeps the last sample of each bucket. A series with a single
	// bucket keeps no point, which is right because its rate is undefined.
	sampleArraysPointsTmpl = `arraySort(x -> (x.1, NOT isNaN(x.2), x.2), groupArray((toStartOfInterval(toDateTime(intDiv(unix_milli, 1000)), toIntervalSecond(%d)), value))) AS series_samples, arrayFilter((x, next) -> x.1 != next.1, series_samples, arrayRotateLeft(series_samples, 1)) AS series_points`

	sampleArraysChangeTmpl = `arrayJoin(arrayMap((previous, current) -> (current.1, %s), arrayPopBack(series_points), arrayPopFront(series_points))) AS series_change`

	sampleArraysIncrease = `if(current.2 < previous.2, current.2, current.2 - previous.2)`
	sampleArraysRate     = sampleArraysIncrease + ` / (current.1 - previous.1)`
)

func ratesFromSampleArrays(query qbtypes.QueryBuilderQuery[qbtypes.MetricAggregation], samplesTable string) bool {
	switch query.Aggregations[0].TimeAggregation {
	case metrictypes.TimeAggregationRate, metrictypes.TimeAggregationIncrease:
	default:
		return false
	}

	switch samplesTable {
	case metricstelemetryschema.SamplesV4TableName, metricstelemetryschema.SamplesV4BufferTableName:
	default:
		return false
	}

	return query.StepInterval.Duration <= maxSampleArraysStep
}

// buildRateFromSampleArrays returns the rows RateTmpl and IncreaseTmpl give,
// without a group per series and time bucket or a sort of all of them.
func buildRateFromSampleArrays(
	start, end uint64,
	query qbtypes.QueryBuilderQuery[qbtypes.MetricAggregation],
	metricNames []string,
	samplesTable string,
	timeSeriesCTE string,
	timeSeriesCTEArgs []any,
) (string, []any) {
	change := sampleArraysIncrease
	if query.Aggregations[0].TimeAggregation == metrictypes.TimeAggregationRate {
		change = sampleArraysRate
	}

	seriesSb := sqlbuilder.NewSelectBuilder()
	changesSb := sqlbuilder.NewSelectBuilder()
	rowsSb := sqlbuilder.NewSelectBuilder()
	rowsSb.Select("series_change.1 AS ts")

	for i, g := range query.GroupBy {
		alias := sqlbuilder.Escape(GroupByColumnAlias(i, g.Name))
		seriesSb.SelectMore(sqlbuilder.Escape(seriesLabel(i, g.Name)))
		changesSb.SelectMore(alias)
		rowsSb.SelectMore(alias)
	}

	seriesSb.SelectMore(fmt.Sprintf(sampleArraysPointsTmpl, int64(query.StepInterval.Seconds())))
	seriesSb.From(fmt.Sprintf("%s.%s AS points", metricstelemetryschema.DBName, samplesTable))
	seriesSb.JoinWithOption(sqlbuilder.InnerJoin, timeSeriesCTE, "points.fingerprint = filtered_time_series.fingerprint")
	seriesSb.Where(
		seriesSb.In("metric_name", sqlbuilder.List(metricNames)),
		seriesSb.GTE("unix_milli", start),
		seriesSb.LT("unix_milli", end),
	)
	seriesSb.GroupBy("fingerprint")
	seriesQuery, args := seriesSb.BuildWithFlavor(sqlbuilder.ClickHouse, timeSeriesCTEArgs...)

	changesSb.SelectMore(fmt.Sprintf(sampleArraysChangeTmpl, change))
	changesSb.From(fmt.Sprintf("(%s)", sqlbuilder.Escape(seriesQuery)))
	changesQuery, args := changesSb.BuildWithFlavor(sqlbuilder.ClickHouse, args...)

	rowsSb.SelectMore("series_change.2 AS per_series_value")
	rowsSb.From(fmt.Sprintf("(%s)", sqlbuilder.Escape(changesQuery)))

	return rowsSb.BuildWithFlavor(sqlbuilder.ClickHouse, args...)
}
