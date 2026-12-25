package querybuildertypesv5

import (
	"math"
	"slices"
	"strconv"
	"strings"
)

const (
	DefaultOrderByKey = "__result"
)

// OrderAndLimitSeries applies the offset only when SQL has not already skipped groups.
func (q *QueryBuilderQuery[T]) OrderAndLimitSeries(buckets []*AggregationBucket, offset int) {
	if len(buckets) == 0 {
		return
	}
	order := make([]seriesOrder, len(q.Order))
	for i, clause := range q.ResolvedOrder() {
		order[i].OrderBy = clause.OrderBy
		if !clause.IsAggregation {
			continue
		}
		order[i].byValue = true
		if len(q.Aggregations) == 1 {
			continue
		}
		values := make(map[string]float64)
		for _, bucket := range buckets {
			if bucket.Index == clause.AggregationIndex {
				for _, series := range bucket.Series {
					values[GetUniqueSeriesKey(series.Labels)] = calculateSeriesValue(series)
				}
				break
			}
		}
		order[i].groupValues = values
	}
	for _, bucket := range buckets {
		bucket.Series = applySeriesLimit(bucket.Series, order, q.Limit, offset)
	}
}

// ApplySeriesLimit sorts the series by the order criteria, skips the first offset of them and keeps at most limit.
func ApplySeriesLimit(series []*TimeSeries, orderBy []OrderBy, limit, offset int) []*TimeSeries {
	order := make([]seriesOrder, len(orderBy))
	for i, clause := range orderBy {
		order[i] = seriesOrder{OrderBy: clause, byValue: clause.Key.Name == DefaultOrderByKey}
	}
	return applySeriesLimit(series, order, limit, offset)
}

type seriesOrder struct {
	OrderBy
	byValue bool
	// For multiple aggregations, rank each group by the requested bucket.
	groupValues map[string]float64
}

type seriesSortData struct {
	series   *TimeSeries
	value    float64
	groupKey string
	labels   map[string]string
}

func applySeriesLimit(series []*TimeSeries, effectiveOrderBy []seriesOrder, limit, offset int) []*TimeSeries {
	if len(series) == 0 {
		return series
	}

	// If no orderBy is specified, sort by value in descending order
	if len(effectiveOrderBy) == 0 {
		effectiveOrderBy = []seriesOrder{{OrderBy: OrderBy{Direction: OrderDirectionDesc}, byValue: true}}
	}

	// Cache series values and labels
	needsGroupKey := slices.ContainsFunc(effectiveOrderBy, func(o seriesOrder) bool { return o.groupValues != nil })
	needsValue := slices.ContainsFunc(effectiveOrderBy, func(o seriesOrder) bool { return o.byValue && o.groupValues == nil })
	needsLabels := slices.ContainsFunc(effectiveOrderBy, func(o seriesOrder) bool { return !o.byValue })
	data := make([]seriesSortData, len(series))
	for i, s := range series {
		d := seriesSortData{series: s}
		if needsGroupKey {
			d.groupKey = GetUniqueSeriesKey(s.Labels)
		}
		if needsValue {
			d.value = calculateSeriesValue(s)
		}
		if needsLabels {
			d.labels = make(map[string]string, len(s.Labels))
			for _, label := range s.Labels {
				d.labels[label.Key.Name] = convertValueToString(label.Value)
			}
		}
		data[i] = d
	}

	// Sort the series based on the order criteria
	slices.SortStableFunc(data, func(i, j seriesSortData) int {
		if compareSeries(&i, &j, effectiveOrderBy) {
			return -1
		}
		if compareSeries(&j, &i, effectiveOrderBy) {
			return 1
		}
		return 0
	})
	for i := range data {
		series[i] = data[i].series
	}

	if offset > 0 {
		series = series[min(offset, len(series)):]
	}

	// Apply limit if specified
	if limit > 0 && len(series) > limit {
		return series[:limit]
	}

	return series
}

// compareSeries compares two time series based on the order criteria
// Returns true if series i should come before series j.
func compareSeries(i, j *seriesSortData, orderBy []seriesOrder) bool {
	for _, order := range orderBy {
		columnName := order.Key.Name
		direction := order.Direction

		if order.byValue {
			valueI := i.value
			valueJ := j.value
			if order.groupValues != nil {
				var okI, okJ bool
				valueI, okI = order.groupValues[i.groupKey]
				valueJ, okJ = order.groupValues[j.groupKey]
				if okI != okJ {
					return okI // Put groups missing the requested aggregation last.
				}
			}

			if valueI != valueJ {
				if direction == OrderDirectionAsc {
					return valueI < valueJ
				} else { // desc
					return valueI > valueJ
				}
			}
		} else {
			labelI, existsI := i.labels[columnName]
			labelJ, existsJ := j.labels[columnName]

			if existsI != existsJ {
				// Handle missing labels - non-existent labels come first
				return !existsI
			}

			if existsI && existsJ {
				comparison := strings.Compare(labelI, labelJ)
				if comparison != 0 {
					if direction == OrderDirectionAsc {
						return comparison < 0
					} else { // desc
						return comparison > 0
					}
				}
			}
		}
	}

	// If all order criteria are equal, preserve original order
	return false
}

// calculateSeriesValue calculates the representative value for a time series
// For single-point series (like table queries), returns that value
// For multi-point series, returns the average of non-NaN/non-Inf values.
func calculateSeriesValue(series *TimeSeries) float64 {
	if len(series.Values) == 0 {
		return 0.0
	}

	// For single-point series, return that value directly
	if len(series.Values) == 1 {
		value := calculatePointValue(series.Values[0])
		if math.IsNaN(value) || math.IsInf(value, 0) {
			return 0.0
		}
		return value
	}

	// For multi-point series, calculate average of valid values
	var sum float64
	var count float64

	for _, point := range series.Values {
		value := calculatePointValue(point)
		if math.IsNaN(value) || math.IsInf(value, 0) {
			continue
		}
		sum += value
		count++
	}

	// Avoid division by zero
	if count == 0 {
		return 0.0
	}

	return sum / count
}

// calculatePointValue returns what a point contributes to its series' rank.
// Heatmap points carry one count per bucket in Values and leave Value at zero,
// so they rank on the total across buckets.
func calculatePointValue(point *TimeSeriesValue) float64 {
	if len(point.Values) == 0 {
		return point.Value
	}

	var total float64
	for _, value := range point.Values {
		if math.IsNaN(value) || math.IsInf(value, 0) {
			continue
		}
		total += value
	}

	return total
}

// convertValueToString converts various types to string for comparison.
func convertValueToString(value any) string {
	switch v := value.(type) {
	case string:
		return v
	case int:
		return strconv.FormatInt(int64(v), 10)
	case int64:
		return strconv.FormatInt(v, 10)
	case float64:
		return strconv.FormatFloat(v, 'f', -1, 64)
	case bool:
		if v {
			return "true"
		}
		return "false"
	default:
		return ""
	}
}
