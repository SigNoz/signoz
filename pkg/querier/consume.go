package querier

import (
	"encoding/binary"
	"encoding/json"
	"fmt"
	"math"
	"reflect"
	"regexp"
	"slices"
	"sort"
	"strconv"
	"strings"
	"time"

	"github.com/ClickHouse/clickhouse-go/v2/lib/chcol"
	"github.com/ClickHouse/clickhouse-go/v2/lib/driver"
	"github.com/SigNoz/signoz/pkg/errors"
	qbtypes "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
	"github.com/SigNoz/signoz/pkg/types/spantypes"
	"github.com/SigNoz/signoz/pkg/types/telemetrystoretypes"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
)

var (
	aggRe = regexp.MustCompile(`^__result_(\d+)$`)
	// keyAliasRe matches the traces statement builder's positional column-alias prefix
	// `__SELECT_KEY_<n>_` / `__GROUP_BY_KEY_<n>_`, which disambiguates select/group-by
	// aliases from real table columns in the generated SQL. It is stripped here so the
	// original field name surfaces as the label / column / raw-data key.
	keyAliasRe = regexp.MustCompile(`^__(?:SELECT|GROUP_BY)_KEY_\d+_`)
	// legacyReservedColumnTargetAliases identifies result value from a user
	// written clickhouse query. The column alias indcate which value is
	// to be considered as final result (or target).
	legacyReservedColumnTargetAliases = []string{"__result", "__value", "result", "res", "value"}
)

// timeSeriesPointsChunk is how many points readAsTimeSeries allocates together.
const timeSeriesPointsChunk = 256

// stripKeyAlias removes the __SELECT_KEY_<n>_ / __GROUP_BY_KEY_<n>_ prefix from a result
// column name, recovering the field name; unprefixed names are returned unchanged.
func stripKeyAlias(name string) string {
	return keyAliasRe.ReplaceAllString(name, "")
}

// unwrapVariant decodes a scan envelope: the chcol.Variant the driver scans a Dynamic column (a JSON
// path such as body_v2.level) into, and the JSONValue a whole JSON column scans into. The attributes
// bag decodes flat so its dotted keys merge with the legacy attribute maps and a key stored at both a
// scalar and an object path stays two keys; the scope and resource decode flat too, keeping their
// attributes dotted; every other JSON column decodes nested.
func unwrapVariant(name string, val any) any {
	switch v := val.(type) {
	case chcol.Variant:
		return v.Any()
	case telemetrystoretypes.JSONValue:
		switch name {
		case "attributes", "scope", "resource":
			return v.Flatten()
		}
		return v.Nest()
	}
	return val
}

// labelValue renders a group-by value the payload cannot carry as a scalar — a JSON column, or a
// Dynamic one — as a stable string, so that rows differing only in that value land in different
// series. JSON goes through encoding/json for its sorted map keys: ClickHouse groups documents by
// structure, so two rows it considers equal have to produce the same label.
func labelValue(val any) string {
	val = unwrapVariant("", val)
	if val == nil {
		return ""
	}
	if v, ok := val.(map[string]any); ok {
		if raw, err := json.Marshal(v); err == nil {
			return string(raw)
		}
	}
	return fmt.Sprint(val)
}

// consume reads every row and shapes it into the payload expected for the
// given request type.
//
// * Time-series - *qbtypes.TimeSeriesData
// * Scalar      - *qbtypes.ScalarData
// * Raw         - *qbtypes.RawData
// * Heatmap and distribution - *qbtypes.TimeSeriesData with one count per bucket at each point.
func consume(rows driver.Rows, kind qbtypes.RequestType, queryWindow *qbtypes.TimeRange, step qbtypes.Step, queryName string) (any, error) {
	var (
		payload any
		err     error
	)

	switch kind {
	case qbtypes.RequestTypeTimeSeries:
		payload, err = readAsTimeSeries(rows, queryWindow, step, queryName)
	case qbtypes.RequestTypeScalar:
		payload, err = readAsScalar(rows, queryName)
	case qbtypes.RequestTypeHeatmap, qbtypes.RequestTypeDistribution:
		payload, err = readAsHeatmap(rows, queryWindow, step, queryName)
	case qbtypes.RequestTypeRaw, qbtypes.RequestTypeTrace, qbtypes.RequestTypeRawStream:
		payload, err = readAsRaw(rows, queryName)
		// TODO: add support for other request types
	}

	return payload, err
}

// timeSeriesColumn is what readAsTimeSeries needs to know about a column on every row.
type timeSeriesColumn struct {
	name string
	// aggregation is the N of a __result_N column, or -1.
	aggregation int
	// slot is the position of aggregation among the aggregations of the query.
	slot int
	// isFallback marks the value column of a query without __result_N columns.
	isFallback bool
}

func newTimeSeriesColumns(rows driver.Rows) (columns []timeSeriesColumn, slots []any) {
	colTypes := rows.ColumnTypes()
	colNames := rows.Columns()

	numericColsCount := 0
	slots = make([]any, len(colTypes))
	for i, ct := range colTypes {
		slots[i] = reflect.New(ct.ScanType()).Interface()
		if isNumericKind(ct.ScanType()) {
			numericColsCount++
		}
	}

	columns = make([]timeSeriesColumn, len(colNames))
	for i, colName := range colNames {
		name := stripKeyAlias(colName)
		columns[i] = timeSeriesColumn{
			name:        name,
			aggregation: -1,
			isFallback:  numericColsCount == 1 || slices.Contains(legacyReservedColumnTargetAliases, name),
		}
		if m := aggRe.FindStringSubmatch(name); m != nil {
			columns[i].aggregation, _ = strconv.Atoi(m[1])
		}
	}

	return columns, slots
}

// listAggregations returns the sorted aggregations of the columns and sets their
// slots. Slot 0 is aggregation 0, where the value of a fallback column goes.
func listAggregations(columns []timeSeriesColumn) []int {
	aggregations := []int{0}
	for _, column := range columns {
		if column.aggregation >= 0 {
			aggregations = append(aggregations, column.aggregation)
		}
	}
	slices.Sort(aggregations)
	aggregations = slices.Compact(aggregations)

	for i := range columns {
		if columns[i].aggregation >= 0 {
			columns[i].slot, _ = slices.BinarySearch(aggregations, columns[i].aggregation)
		}
	}
	return aggregations
}

// readNumericSlot returns the value of a scan slot of a numeric column. A type
// that a time series does not read is not numeric, and NULL is not valid.
func readNumericSlot(slot any) (value float64, isNumeric bool, isValid bool) {
	switch v := slot.(type) {
	case *float64:
		return *v, true, true
	case *float32:
		return float64(*v), true, true
	case *int64:
		return float64(*v), true, true
	case *int32:
		return float64(*v), true, true
	case *uint64:
		return float64(*v), true, true
	case *uint32:
		return float64(*v), true, true
	case **float64:
		return derefNumeric(*v)
	case **float32:
		return derefNumeric(*v)
	case **int64:
		return derefNumeric(*v)
	case **int32:
		return derefNumeric(*v)
	case **uint64:
		return derefNumeric(*v)
	case **uint32:
		return derefNumeric(*v)
	default:
		return 0, false, false
	}
}

func derefNumeric[T float64 | float32 | int64 | int32 | uint64 | uint32](v *T) (float64, bool, bool) {
	if v == nil {
		return 0, true, false
	}
	return float64(*v), true, true
}

func readAsTimeSeries(rows driver.Rows, queryWindow *qbtypes.TimeRange, step qbtypes.Step, queryName string) (*qbtypes.TimeSeriesData, error) {
	columns, slots := newTimeSeriesColumns(rows)

	type labelValueAt struct {
		column int
		value  any
	}
	type aggregationValue struct {
		slot  int
		value float64
	}

	aggregations := listAggregations(columns)

	// the labels of a row lead to its group, and a group has one series for each of aggregations
	groupByLabels := map[string]int{}
	var groups [][]*qbtypes.TimeSeries
	stepMs := uint64(step.Milliseconds())

	// reused by every row
	var (
		key       []byte
		labels    = make([]labelValueAt, 0, len(columns))
		aggValues = make([]aggregationValue, 0, len(columns))
	)
	// the column index and the length keep apart rows whose labels hold the same values in another order
	addLabel := func(column int, value string) {
		labels = append(labels, labelValueAt{column: column, value: value})
		key = binary.AppendUvarint(key, uint64(column))
		key = binary.AppendUvarint(key, uint64(len(value)))
		key = append(key, value...)
	}

	var points []qbtypes.TimeSeriesValue

	for rows.Next() {
		if err := rows.Scan(slots...); err != nil {
			return nil, err
		}

		var (
			ts            int64
			fallbackValue float64 // value when NO __result_N columns exist
			fallbackSeen  bool
		)
		key, labels, aggValues = key[:0], labels[:0], aggValues[:0]

		for idx, ptr := range slots {
			switch v := ptr.(type) {
			case *time.Time:
				ts = v.UnixMilli()

			case *string:
				addLabel(idx, *v)

			case **string:
				var val string
				if *v != nil {
					val = **v
				}
				addLabel(idx, val)

			case *telemetrystoretypes.JSONValue, *chcol.Variant:
				addLabel(idx, labelValue(derefValue(ptr)))

			default:
				val, isNumeric, isValid := readNumericSlot(ptr)
				switch column := columns[idx]; {
				case !isNumeric || !isValid:
					continue
				case column.aggregation >= 0:
					aggValues = append(aggValues, aggregationValue{slot: column.slot, value: val})
				case column.isFallback:
					fallbackValue = val
					fallbackSeen = true
				default:
					// numeric label
					labels = append(labels, labelValueAt{column: idx, value: val})
					key = binary.AppendUvarint(key, uint64(idx))
					key = binary.LittleEndian.AppendUint64(key, math.Float64bits(val))
				}
			}
		}

		// Edge-case: no __result_N columns, but a single numeric column present
		if len(aggValues) == 0 && fallbackSeen {
			aggValues = append(aggValues, aggregationValue{value: fallbackValue})
		}

		if ts == 0 || len(aggValues) == 0 {
			continue // nothing useful
		}

		group, ok := groupByLabels[string(key)]
		if !ok {
			group = len(groups)
			groupByLabels[string(key)] = group
			groups = append(groups, make([]*qbtypes.TimeSeries, len(aggregations)))
		}

		// one point per aggregation in this row
		for _, agg := range aggValues {
			if math.IsNaN(agg.value) || math.IsInf(agg.value, 0) {
				continue
			}

			series := groups[group][agg.slot]
			if series == nil {
				series = &qbtypes.TimeSeries{Labels: make([]*qbtypes.Label, len(labels))}
				for i, label := range labels {
					series.Labels[i] = &qbtypes.Label{
						Key:   telemetrytypes.TelemetryFieldKey{Name: columns[label.column].name},
						Value: label.value,
					}
				}
				groups[group][agg.slot] = series
			}

			if len(points) == cap(points) {
				points = make([]qbtypes.TimeSeriesValue, 0, timeSeriesPointsChunk)
			}
			points = append(points, qbtypes.TimeSeriesValue{
				Timestamp: ts,
				Value:     agg.value,
				Partial:   isPartialValue(ts, queryWindow, stepMs),
			})
			series.Values = append(series.Values, &points[len(points)-1])
		}
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}

	buckets := make([]*qbtypes.AggregationBucket, len(aggregations))
	for slot, aggregation := range aggregations {
		buckets[slot] = &qbtypes.AggregationBucket{
			Index: aggregation,
			Alias: "__result_" + strconv.Itoa(aggregation),
		}
	}
	for _, group := range groups {
		for slot, series := range group {
			if series != nil {
				buckets[slot].Series = append(buckets[slot].Series, series)
			}
		}
	}

	var nonEmpty []*qbtypes.AggregationBucket
	for _, b := range buckets {
		if len(b.Series) > 0 {
			nonEmpty = append(nonEmpty, b)
		}
	}

	return &qbtypes.TimeSeriesData{
		QueryName:    queryName,
		Aggregations: nonEmpty,
	}, nil
}

func hasHeatmapBucketBounds(colNames []string) bool {
	var hasMin, hasMax bool
	for _, colName := range colNames {
		switch stripKeyAlias(colName) {
		case qbtypes.HeatmapBucketMinColumn:
			hasMin = true
		case qbtypes.HeatmapBucketMaxColumn:
			hasMax = true
		}
	}
	return hasMin && hasMax
}

// readAsHeatmap folds one row per cell — (timestamp, group labels, bucket bounds, count) — into one series per group.
func readAsHeatmap(rows driver.Rows, queryWindow *qbtypes.TimeRange, step qbtypes.Step, queryName string) (*qbtypes.TimeSeriesData, error) {
	colTypes := rows.ColumnTypes()
	colNames := rows.Columns()

	if !hasHeatmapBucketBounds(colNames) {
		return nil, errors.NewInvalidInputf(errors.CodeInvalidInput,
			"a heatmap needs a %q and a %q column to know the extent of each bucket",
			qbtypes.HeatmapBucketMinColumn, qbtypes.HeatmapBucketMaxColumn)
	}

	slots := make([]any, len(colTypes))
	for i, ct := range colTypes {
		slots[i] = reflect.New(ct.ScanType()).Interface()
	}

	stepMs := uint64(step.Milliseconds())

	accumulator := newHeatmapAccumulator()

	for rows.Next() {
		if err := rows.Scan(slots...); err != nil {
			return nil, err
		}

		var (
			ts      int64
			bounds  bucketBounds
			count   float64
			lblVals []string
			lblObjs []*qbtypes.Label
		)

		for idx, ptr := range slots {
			name := stripKeyAlias(colNames[idx])
			value := derefValue(ptr)

			if t, ok := value.(time.Time); ok {
				ts = t.UnixMilli()
				continue
			}

			switch name {
			case qbtypes.HeatmapBucketMinColumn:
				bounds.Lower = numericAsFloat(value)
			case qbtypes.HeatmapBucketMaxColumn:
				bounds.Upper = numericAsFloat(value)
			default:
				if aggRe.MatchString(name) || slices.Contains(legacyReservedColumnTargetAliases, name) {
					count = numericAsFloat(value)
					continue
				}
				// a nullable label column comes back as a nil any, which would
				// otherwise key the series on the literal "<nil>"
				if value == nil {
					value = ""
				}
				lblVals = append(lblVals, fmt.Sprint(value))
				lblObjs = append(lblObjs, &qbtypes.Label{
					Key:   telemetrytypes.TelemetryFieldKey{Name: name},
					Value: value,
				})
			}
		}

		if ts == 0 || !isValidBucketBounds(bounds) || math.IsNaN(count) || math.IsInf(count, 0) {
			continue
		}
		sort.Strings(lblVals)
		labelsKey := strings.Join(lblVals, ",")

		if err := accumulator.addCell(labelsKey, lblObjs, ts, bounds, count); err != nil {
			return nil, err
		}
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}

	return accumulator.foldSeries(queryWindow, stepMs, queryName)
}

// isPartialValue reports whether the step interval starting at timestamp is only
// partly covered by the query window, which happens when the window boundaries
// are not step-aligned.
func isPartialValue(timestamp int64, queryWindow *qbtypes.TimeRange, stepMs uint64) bool {
	if stepMs == 0 || queryWindow == nil {
		return false
	}

	timestampMs := uint64(timestamp)

	// For the first interval, check if query start is misaligned
	// The first complete interval starts at the first timestamp >= queryWindow.From that is aligned to step
	firstCompleteInterval := queryWindow.From
	if queryWindow.From%stepMs != 0 {
		// Round up to next step boundary
		firstCompleteInterval = ((queryWindow.From / stepMs) + 1) * stepMs
	}

	// If timestamp is before the first complete interval, it's partial
	if timestampMs < firstCompleteInterval {
		return true
	}

	// For the last interval, check if it would extend beyond query end
	if timestampMs+stepMs > queryWindow.To {
		return queryWindow.To%stepMs != 0
	}

	return false
}

func isNumericKind(t reflect.Type) bool {
	if t == nil {
		return false
	}
	for t.Kind() == reflect.Pointer || t.Kind() == reflect.UnsafePointer {
		t = t.Elem()
	}
	switch t.Kind() {
	case reflect.Float32, reflect.Float64,
		reflect.Int, reflect.Int8, reflect.Int16, reflect.Int32, reflect.Int64,
		reflect.Uint, reflect.Uint8, reflect.Uint16, reflect.Uint32, reflect.Uint64:
		return true
	default:
		return false
	}
}

func readAsScalar(rows driver.Rows, queryName string) (*qbtypes.ScalarData, error) {
	colNames := rows.Columns()
	colTypes := rows.ColumnTypes()

	cd := make([]*qbtypes.ColumnDescriptor, len(colNames))

	var aggIndex int64
	for i, name := range colNames {
		name = stripKeyAlias(name)
		colType := qbtypes.ColumnTypeGroup
		// Builder queries aliases aggregation columns as __result_N (always numeric) and wraps group-by keys with toString (always string);
		// Raw ClickHouse queries may use any aliases.
		// Handling Builder queries, If name like __result_N -> aggregation, otherwise group-by column
		// Handling Raw ClickHouse queries, If type is numeric -> aggregation, otherwise group-by column
		// NOTE: For clickhouse queries, its wrong to assume that numeric columns are always aggregations, user might be grouping by on integer status_code.
		// However, we are fine with this for now. If need arises, simplest way would be to solve this on the frontend side by asking user a mapping of column names to column types.
		if aggRe.MatchString(name) || isNumericKind(colTypes[i].ScanType()) {
			colType = qbtypes.ColumnTypeAggregation
		}
		cd[i] = &qbtypes.ColumnDescriptor{
			TelemetryFieldKey: telemetrytypes.TelemetryFieldKey{Name: name},
			QueryName:         queryName,
			AggregationIndex:  aggIndex,
			Type:              colType,
		}
		if colType == qbtypes.ColumnTypeAggregation {
			aggIndex++
		}
	}

	// Pre-allocate scan slots once
	scan := make([]any, len(colTypes))
	for i := range scan {
		scan[i] = reflect.New(colTypes[i].ScanType()).Interface()
	}

	var data [][]any

	for rows.Next() {
		if err := rows.Scan(scan...); err != nil {
			return nil, err
		}

		// 2. deref each slot into the output row
		row := make([]any, len(scan))
		for i, cell := range scan {
			row[i] = unwrapVariant(cd[i].Name, derefValue(cell))
		}
		data = append(data, row)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}

	return &qbtypes.ScalarData{
		QueryName: queryName,
		Columns:   cd,
		Data:      data,
	}, nil
}

func derefValue(v any) any {
	if v == nil {
		return nil
	}

	val := reflect.ValueOf(v)

	for val.Kind() == reflect.Pointer {
		if val.IsNil() {
			return nil
		}
		val = val.Elem()
	}

	return val.Interface()
}

func readAsRaw(rows driver.Rows, queryName string) (*qbtypes.RawData, error) {
	colTypes := rows.ColumnTypes()
	colNames := rows.Columns()
	names := make([]string, len(colNames))
	slots := make([]reflect.Value, len(colTypes))
	scan := make([]any, len(colTypes))
	for i := range colTypes {
		names[i] = stripKeyAlias(colNames[i])
		slots[i] = reflect.New(colTypes[i].ScanType())
		scan[i] = slots[i].Interface()
	}

	var outRows []*qbtypes.RawRow

	for rows.Next() {
		// a cleared slot keeps the driver from writing into the map or slice of an earlier row
		for i := range slots {
			slots[i].Elem().SetZero()
		}

		if err := rows.Scan(scan...); err != nil {
			return nil, err
		}

		rr := qbtypes.RawRow{
			Data: make(map[string]any, len(names)),
		}

		for i, name := range names {
			// de-reference the typed pointer to any
			val := unwrapVariant(name, slots[i].Elem().Interface())

			// special-case: timestamp column
			if name == "timestamp" || name == "timestamp_datetime" {
				switch t := val.(type) {
				case time.Time:
					rr.Timestamp = t
				case uint64: // epoch-ns stored as integer
					rr.Timestamp = time.Unix(0, int64(t))
				case int64:
					rr.Timestamp = time.Unix(0, t)
				default:
					// leave zero time if unrecognised
				}
			}

			rr.Data[name] = val
		}
		outRows = append(outRows, &rr)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}

	return &qbtypes.RawData{
		QueryName: queryName,
		Rows:      outRows,
	}, nil
}

// mergeSpanAttributeColumns merges (attributes_string, attributes_number, attributes_bool, resources_string) into
// unified "attributes" and "resource" keys, and parses the stringified `events`
// and `links` columns into structured slices. Raw DB columns are removed.
//
// The `attributes` JSON column is flattened in first and the legacy maps merged over it, so maps win on collision.
func mergeSpanAttributeColumns(data map[string]any) {
	attrStr, hasStr := data["attributes_string"]
	attrNum, hasNum := data["attributes_number"]
	attrBool, hasBool := data["attributes_bool"]
	// readAsRaw already decoded the JSON column into a flat bag of dotted keys via unwrapVariant.
	attrJSON, _ := data["attributes"].(map[string]any)
	// todo(nitya): move to resource json
	resStr, hasRes := data["resources_string"]
	if hasStr || hasNum || hasBool || attrJSON != nil || hasRes {
		attributes := make(map[string]any)
		for k, v := range attrJSON {
			attributes[k] = v
		}
		if m, ok := attrStr.(map[string]string); ok {
			for k, v := range m {
				attributes[k] = v
			}
		}
		if m, ok := attrNum.(map[string]float64); ok {
			for k, v := range m {
				attributes[k] = v
			}
		}
		if m, ok := attrBool.(map[string]bool); ok {
			for k, v := range m {
				attributes[k] = v
			}
		}
		delete(data, "attributes_string")
		delete(data, "attributes_number")
		delete(data, "attributes_bool")
		data["attributes"] = attributes

		resource := map[string]string{}
		if m, ok := resStr.(map[string]string); ok {
			resource = m
		}
		data["resource"] = resource
		delete(data, "resources_string")
	}

	if raw, ok := data["events"]; ok {
		data["events"] = spantypes.ParseEvents(raw)
	}
	if raw, ok := data["links"]; ok {
		data["links"] = spantypes.ParseLinks(raw)
	}
	if column, ok := data["scope"].(map[string]any); ok {
		data["scope"] = spantypes.NewScope(column)
	}
}

// numericAsFloat converts numeric types to float64 efficiently.
func numericAsFloat(v any) float64 {
	switch x := v.(type) {
	case float64:
		return x
	case int64:
		return float64(x)
	case float32:
		return float64(x)
	case int32:
		return float64(x)
	case uint64:
		return float64(x)
	case uint32:
		return float64(x)
	case int:
		return float64(x)
	case uint:
		return float64(x)
	case int16:
		return float64(x)
	case int8:
		return float64(x)
	case uint16:
		return float64(x)
	case uint8:
		return float64(x)
	default:
		return math.NaN()
	}
}
