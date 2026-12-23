package querier

import (
	"reflect"
	"testing"
	"time"

	"github.com/ClickHouse/clickhouse-go/v2/lib/chcol"
	cmock "github.com/SigNoz/clickhouse-go-mock"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/SigNoz/signoz/pkg/errors"
	qbtypes "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
	"github.com/SigNoz/signoz/pkg/types/spantypes"
	"github.com/SigNoz/signoz/pkg/types/telemetrystoretypes"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
)

func TestMergeSpanAttributeColumns_ParsesEventsAndLinks(t *testing.T) {
	data := map[string]any{
		"attributes_string": map[string]string{"http.method": "GET"},
		"attributes_number": map[string]float64{"http.status_code": 200},
		"attributes_bool":   map[string]bool{"is_root": true},
		"resources_string":  map[string]string{"service.name": "api"},
		"events": []string{
			`{"name":"request_received","timeUnixNano":1778489782759245000,"attributeMap":{"http.method":"GET","http.route":"/api/chat"}}`,
			`{"name":"cache_lookup","timeUnixNano":1778489782811697000,"attributeMap":{"cache.hit":"true","cache.key":"user:123:prompt"}}`,
		},
		"links": `[{"traceId":"abc","spanId":"123","refType":"CHILD_OF"},{"traceId":"def","spanId":"456","refType":"FOLLOWS_FROM"}]`,
	}

	mergeSpanAttributeColumns(data)

	attrs, ok := data["attributes"].(map[string]any)
	if !ok {
		t.Fatalf("expected attributes to be map[string]any, got %T", data["attributes"])
	}
	if attrs["http.method"] != "GET" || attrs["http.status_code"] != float64(200) || attrs["is_root"] != true {
		t.Fatalf("attributes not merged correctly: %#v", attrs)
	}

	res, ok := data["resource"].(map[string]string)
	if !ok || res["service.name"] != "api" {
		t.Fatalf("resource not set correctly: %#v", data["resource"])
	}

	for _, removed := range []string{"attributes_string", "attributes_number", "attributes_bool", "resources_string"} {
		if _, present := data[removed]; present {
			t.Fatalf("expected %s to be removed", removed)
		}
	}

	events, ok := data["events"].([]spantypes.EventV2)
	if !ok {
		t.Fatalf("expected events to be []spantypes.EventV2, got %T", data["events"])
	}
	wantEvents := []spantypes.EventV2{
		{
			Name:         "request_received",
			TimeUnixNano: 1778489782759245000,
			Attributes:   map[string]any{"http.method": "GET", "http.route": "/api/chat"},
			IsError:      false,
		},
		{
			Name:         "cache_lookup",
			TimeUnixNano: 1778489782811697000,
			Attributes:   map[string]any{"cache.hit": "true", "cache.key": "user:123:prompt"},
		},
	}
	if !reflect.DeepEqual(events, wantEvents) {
		t.Fatalf("events parsed incorrectly:\n got:  %#v\nwant: %#v", events, wantEvents)
	}

	links, ok := data["links"].([]spantypes.Link)
	if !ok {
		t.Fatalf("expected links to be []spantypes.Link, got %T", data["links"])
	}
	wantLinks := []spantypes.Link{
		{TraceID: "abc", SpanID: "123"},
		{TraceID: "def", SpanID: "456"},
	}
	if !reflect.DeepEqual(links, wantLinks) {
		t.Fatalf("links parsed incorrectly:\n got:  %#v\nwant: %#v", links, wantLinks)
	}
}

// jsonColumn builds a JSONValue from dotted leaf paths, as ClickHouse stores them.
func jsonColumn(paths map[string]any) telemetrystoretypes.JSONValue {
	j := chcol.NewJSON()
	for path, value := range paths {
		j.SetValueAtPath(path, value)
	}
	return telemetrystoretypes.NewJSONValue(*j)
}

// A JSON path (e.g. body_v2.level) comes back as a Dynamic column scanned into a chcol.Variant
// envelope; a whole JSON column scans into a JSONValue, which decodes flat for the attributes bag and
// nested for every other column.
func TestUnwrapVariant(t *testing.T) {
	jsonCol := jsonColumn(map[string]any{"level": "error", "attrs.code": int64(500)})
	nullCol := jsonColumn(map[string]any{"level": "error", "absent": chcol.Variant{}})
	scopeAttrs := chcol.NewJSON()
	scopeAttrs.SetValueAtPath("lib.lang", "go")
	scopeCol := jsonColumn(map[string]any{"name": "io.opentelemetry.http", "version": "1.2.0", "attributes": scopeAttrs})
	resourceAttrs := chcol.NewJSON()
	resourceAttrs.SetValueAtPath("service.name", "signoz")
	resourceAttrs.SetValueAtPath("signoz.resource.kind", "role")
	resourceCol := jsonColumn(map[string]any{"attributes": resourceAttrs})

	testCases := []struct {
		name   string
		column string
		input  any
		want   any
	}{
		{name: "VariantScalar", column: "", input: chcol.NewDynamicWithType("error", "String"), want: "error"},
		{name: "EmptyDynamic", column: "", input: chcol.Dynamic{}, want: nil},
		{name: "PlainValuePassthrough", column: "", input: uint64(3), want: uint64(3)},
		{name: "JSONColumnNested", column: "body_v2", input: jsonCol, want: map[string]any{"level": "error", "attrs": map[string]any{"code": float64(500)}}},
		{name: "AttributesColumnFlat", column: "attributes", input: jsonCol, want: map[string]any{"level": "error", "attrs.code": float64(500)}},
		{name: "AttributesColumnDropsNullPaths", column: "attributes", input: nullCol, want: map[string]any{"level": "error"}},
		{name: "ScopeColumnFlat", column: "scope", input: scopeCol, want: map[string]any{"name": "io.opentelemetry.http", "version": "1.2.0", "attributes": map[string]any{"lib.lang": "go"}}},
		{name: "ResourceColumnFlat", column: "resource", input: resourceCol, want: map[string]any{"attributes": map[string]any{"service.name": "signoz", "signoz.resource.kind": "role"}}},
	}
	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			assert.Equal(t, testCase.want, unwrapVariant(testCase.column, testCase.input))
		})
	}
}

func TestMergeSpanAttributeColumns_EmptyEventsAndLinks(t *testing.T) {
	data := map[string]any{
		"events": []string{},
		"links":  "[]",
	}

	mergeSpanAttributeColumns(data)

	if events, ok := data["events"].([]spantypes.EventV2); !ok || len(events) != 0 {
		t.Fatalf("expected empty []spantypes.EventV2, got %#v", data["events"])
	}
	if links, ok := data["links"].([]spantypes.Link); !ok || len(links) != 0 {
		t.Fatalf("expected empty []spantypes.Link, got %#v", data["links"])
	}
}

func TestMergeSpanAttributeColumns_Scope(t *testing.T) {
	testCases := []struct {
		name  string
		scope map[string]any
		want  spantypes.Scope
	}{
		{
			name:  "SetFields_Kept",
			scope: map[string]any{"name": "io.opentelemetry.http", "version": "1.2.0", "attributes": map[string]any{"lib.lang": "go"}},
			want:  spantypes.Scope{"name": "io.opentelemetry.http", "version": "1.2.0", "attributes": map[string]any{"lib.lang": "go"}},
		},
		{
			name:  "UnsetDeclaredPaths_Empty",
			scope: map[string]any{"name": "", "version": "", "attributes": map[string]any{}},
			want:  spantypes.Scope{},
		},
	}
	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			data := map[string]any{"scope": testCase.scope}
			mergeSpanAttributeColumns(data)
			assert.Equal(t, testCase.want, data["scope"])
		})
	}
}

// readAsRaw decodes the JSON column into a flat bag of dotted keys before this runs; mergeSpanAttributeColumns
// copies that bag and overlays the legacy string/number/bool maps, which win on collision.
func TestMergeSpanAttributeColumns_JSONColumn(t *testing.T) {
	testCases := []struct {
		name string
		data map[string]any
		want map[string]any
	}{
		{
			name: "JSONOnly_FlatBagCopied_PreservesTypes",
			data: map[string]any{
				"attributes": map[string]any{"http.route": "/api/pay", "http.retry.count": float64(3), "cache.hit": true},
			},
			want: map[string]any{"http.route": "/api/pay", "http.retry.count": float64(3), "cache.hit": true},
		},
		{
			name: "Straddle_MapsWinOnCollision_JSONFillsGaps",
			data: map[string]any{
				"attributes_string": map[string]string{"http.route": "/old", "only.map": "m"},
				"attributes_number": map[string]float64{"http.status": 500},
				"attributes":        map[string]any{"http.route": "/new", "only.json": "j"},
			},
			want: map[string]any{"http.route": "/old", "only.map": "m", "http.status": float64(500), "only.json": "j"},
		},
		{
			name: "MapOnly_EmptyJSONBag_KeepsMapValues",
			data: map[string]any{
				"attributes_string": map[string]string{"http.route": "/map"},
				"attributes_number": map[string]float64{"http.status": 200},
				"attributes_bool":   map[string]bool{"cache.hit": true},
				"attributes":        map[string]any{},
			},
			want: map[string]any{"http.route": "/map", "http.status": float64(200), "cache.hit": true},
		},
		{
			name: "MapOnly_NilJSON_BehavesAsAbsent",
			data: map[string]any{
				"attributes_string": map[string]string{"http.route": "/map"},
				"attributes":        map[string]any(nil),
			},
			want: map[string]any{"http.route": "/map"},
		},
		{
			name: "Arrays_StayLeafValues",
			data: map[string]any{
				"attributes": map[string]any{"http.tags": []any{"a", "b"}, "http.codes": []any{float64(1), float64(2)}},
			},
			want: map[string]any{"http.tags": []any{"a", "b"}, "http.codes": []any{float64(1), float64(2)}},
		},
		{
			name: "ScalarAndObjectKey_BothSurvive",
			data: map[string]any{
				"attributes": map[string]any{"db.function": "refresh", "db.function.arg": float64(2)},
			},
			want: map[string]any{"db.function": "refresh", "db.function.arg": float64(2)},
		},
		{
			name: "DualWritten_IndexKeysAndJSONArrayCoexist",
			data: map[string]any{
				"attributes_number": map[string]float64{"http.items.0.a": 1},
				"attributes":        map[string]any{"http.items": []any{map[string]any{"a": float64(1)}}},
			},
			want: map[string]any{"http.items.0.a": float64(1), "http.items": []any{map[string]any{"a": float64(1)}}},
		},
		{
			name: "ScalarValueStaysScalar",
			data: map[string]any{
				"attributes": map[string]any{"http": "plaintext"},
			},
			want: map[string]any{"http": "plaintext"},
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			mergeSpanAttributeColumns(testCase.data)

			attrs, ok := testCase.data["attributes"].(map[string]any)
			require.True(t, ok, "attributes should be map[string]any, got %T", testCase.data["attributes"])
			assert.Equal(t, testCase.want, attrs)
			for _, removed := range []string{"attributes_string", "attributes_number", "attributes_bool"} {
				_, present := testCase.data[removed]
				assert.False(t, present, "%s should be removed", removed)
			}
		})
	}
}

func TestReadAsRawSkipping(t *testing.T) {
	testCases := []struct {
		name        string
		values      []string
		skip        int
		wantSkipped int
		wantIDs     []string
	}{
		{name: "NoSkip", values: []string{"a", "b", "c"}, skip: 0, wantSkipped: 0, wantIDs: []string{"a", "b", "c"}},
		{name: "SkipInsideResult", values: []string{"d", "e", "f", "g"}, skip: 2, wantSkipped: 2, wantIDs: []string{"f", "g"}},
		{name: "SkipWholeResult", values: []string{"h", "i"}, skip: 2, wantSkipped: 2, wantIDs: nil},
		{name: "SkipPastResult", values: []string{"j"}, skip: 5, wantSkipped: 1, wantIDs: nil},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			values := make([][]any, len(testCase.values))
			for i, value := range testCase.values {
				values[i] = []any{value}
			}
			rows := cmock.NewRows([]cmock.ColumnType{{Name: "id", Type: "String"}}, values)
			for i := 0; i < testCase.skip && i < len(values); i++ {
				rows.RowError(i, errors.New(errors.TypeInternal, errors.CodeInternal, "skipped row was scanned"))
			}

			data, skipped, err := readAsRawSkipping(rows, "A", testCase.skip)
			require.NoError(t, err)

			var ids []string
			for _, row := range data.Rows {
				ids = append(ids, row.Data["id"].(string))
			}
			assert.Equal(t, testCase.wantSkipped, skipped)
			assert.Equal(t, testCase.wantIDs, ids)
		})
	}
}

func TestReadAsTimeSeries_PreservesWholeWindowOrder(t *testing.T) {
	first := time.Unix(60, 0)
	second := first.Add(time.Minute)
	columns := []cmock.ColumnType{
		{Name: "ts", Type: "DateTime"},
		{Name: "__GROUP_BY_KEY_0_severity_text", Type: "String"},
		{Name: "__result_0", Type: "UInt64"},
		{Name: "__result_1", Type: "Float64"},
	}
	// SQL ranks ERROR above INFO by max(duration). Averaging buckets would reverse them.
	values := [][]any{
		{second, "ERROR", uint64(1), 0.0}, {first, "ERROR", uint64(1), 10.0},
		{second, "INFO", uint64(1), 6.0}, {first, "INFO", uint64(1), 6.0},
	}
	query := qbtypes.QueryBuilderQuery[qbtypes.LogAggregation]{
		Signal:       telemetrytypes.SignalLogs,
		Aggregations: []qbtypes.LogAggregation{{Expression: "count()"}, {Expression: "max(duration)"}},
		GroupBy:      []qbtypes.GroupByKey{{TelemetryFieldKey: telemetrytypes.TelemetryFieldKey{Name: "severity_text"}}},
		Order:        []qbtypes.OrderBy{{Key: qbtypes.OrderByKey{TelemetryFieldKey: telemetrytypes.TelemetryFieldKey{Name: "__result_1"}}, Direction: qbtypes.OrderDirectionDesc}},
		Limit:        2,
	}
	rows := cmock.NewRows(columns, values)
	data, err := readAsTimeSeries(rows, nil, qbtypes.Step{Duration: time.Minute}, "A", true)
	require.NoError(t, err)
	result := postProcessBuilderQuery(&querier{}, &qbtypes.Result{Value: data}, query, &qbtypes.QueryRangeRequest{RequestType: qbtypes.RequestTypeTimeSeries})
	buckets := result.Value.(*qbtypes.TimeSeriesData).Aggregations
	require.Len(t, buckets, 2)
	for _, bucket := range buckets {
		require.Len(t, bucket.Series, 2)
		for i, severity := range []string{"ERROR", "INFO"} {
			series := bucket.Series[i]
			require.Len(t, series.Labels, 1)
			assert.Equal(t, severity, series.Labels[0].Value)
			require.Len(t, series.Values, 2)
			assert.Equal(t, second.UnixMilli(), series.Values[0].Timestamp)
			assert.Equal(t, first.UnixMilli(), series.Values[1].Timestamp)
		}
	}
}

func TestReadAsTimeSeries_DistinctGroupTuples(t *testing.T) {
	columns := []cmock.ColumnType{
		{Name: "ts", Type: "DateTime"},
		{Name: "__GROUP_BY_KEY_0_from", Type: "String"},
		{Name: "__GROUP_BY_KEY_1_to", Type: "String"},
		{Name: "__result_0", Type: "UInt64"},
	}
	ts := time.Unix(120, 0)
	rows := cmock.NewRows(columns, [][]any{
		{ts, "a", "b", uint64(4)},
		{ts, "b", "a", uint64(3)},
		{ts, "a,b", "c", uint64(2)},
		{ts, "a", "b,c", uint64(1)},
	})
	data, err := readAsTimeSeries(rows, nil, qbtypes.Step{Duration: time.Minute}, "A", true)
	require.NoError(t, err)
	require.Len(t, data.Aggregations, 1)
	series := data.Aggregations[0].Series
	require.Len(t, series, 4)
	for i, item := range series {
		require.Len(t, item.Values, 1)
		assert.Equal(t, float64(4-i), item.Values[0].Value)
	}
}
