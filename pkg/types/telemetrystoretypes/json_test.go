package telemetrystoretypes

import (
	"encoding/json"
	"math"
	"testing"
	"time"

	"github.com/ClickHouse/clickhouse-go/v2/lib/chcol"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func jsonValue(paths map[string]any) JSONValue {
	j := chcol.NewJSON()
	for path, value := range paths {
		j.SetValueAtPath(path, value)
	}
	return JSONValue{column: *j}
}

func TestFlatten(t *testing.T) {
	testCases := []struct {
		name  string
		value JSONValue
		want  map[string]any
	}{
		{
			name:  "ScalarAndObjectKeyBothSurvive",
			value: jsonValue(map[string]any{"db.function": "refresh", "db.function.arg": int64(2)}),
			want:  map[string]any{"db.function": "refresh", "db.function.arg": float64(2)},
		},
		{
			name:  "DropsNullPaths",
			value: jsonValue(map[string]any{"gen_ai.request.model": "gpt-4o", "gen_ai.output.messages": chcol.Variant{}}),
			want:  map[string]any{"gen_ai.request.model": "gpt-4o"},
		},
		{
			name:  "Empty",
			value: jsonValue(map[string]any{}),
			want:  map[string]any{},
		},
	}
	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			assert.Equal(t, testCase.want, testCase.value.Flatten())
		})
	}
}

func TestNest(t *testing.T) {
	value := jsonValue(map[string]any{
		"gen_ai.request.model":    "gpt-4o",
		"gen_ai.prompt.0.content": "hi",
		"gen_ai.prompt.0.role":    "user",
		"gen_ai.output.messages":  chcol.Variant{},
	})
	want := map[string]any{
		"gen_ai": map[string]any{
			"request": map[string]any{"model": "gpt-4o"},
			"prompt":  map[string]any{"0": map[string]any{"content": "hi", "role": "user"}},
		},
	}
	assert.Equal(t, want, value.Nest())
}

func TestMarshalJSON(t *testing.T) {
	value := jsonValue(map[string]any{
		"gen_ai.request.model":   "gpt-4o",
		"gen_ai.output.messages": chcol.Variant{},
	})

	raw, err := json.Marshal(value)
	require.NoError(t, err)
	assert.JSONEq(t, `{"gen_ai.request.model":"gpt-4o"}`, string(raw))
}

func TestUnwrapMatchesJSONRoundTrip(t *testing.T) {
	text := "pointer"
	doc := map[string]any{
		"nil":           nil,
		"string":        "a<b>&\u2028",
		"invalid_utf8":  "a\xff\xfeb",
		"bool":          true,
		"int8":          int8(-1),
		"int16":         int16(-300),
		"int32":         int32(math.MinInt32),
		"int64":         int64(math.MaxInt64),
		"uint8":         uint8(255),
		"uint16":        uint16(65535),
		"uint32":        uint32(math.MaxUint32),
		"uint64":        uint64(math.MaxUint64),
		"float32":       float32(0.1),
		"float64":       0.1,
		"bytes":         []uint8{1, 2},
		"strings":       []string{"a", ""},
		"floats":        []float64{1.5, 2},
		"pointer":       &text,
		"time":          time.Date(2026, 1, 2, 3, 4, 5, 6, time.UTC),
		"variant":       chcol.NewVariant(int64(7)),
		"empty_variant": chcol.Variant{},
		"variants":      []chcol.Variant{chcol.NewVariant("a"), {}},
		"nested":        map[string]any{"a": []any{int64(1), chcol.NewVariant("b"), nil, map[string]any{}}},
		"nil_map":       map[string]any(nil),
		"nil_slice":     []any(nil),
		"json":          jsonValue(map[string]any{"a.b": int64(1), "c": chcol.Variant{}}),
	}

	raw, err := json.Marshal(doc)
	require.NoError(t, err)
	var want map[string]any
	require.NoError(t, json.Unmarshal(raw, &want))
	assert.Equal(t, want, unwrap(doc))
}
