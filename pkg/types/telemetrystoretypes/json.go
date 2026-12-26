package telemetrystoretypes

import (
	"encoding/json"
	"unicode/utf8"

	"github.com/ClickHouse/clickhouse-go/v2/lib/chcol"
)

var (
	_ chcol.JSONDeserializer = (*JSONValue)(nil)
	_ json.Marshaler         = JSONValue{}
)

// JSONValue is the scan target for a ClickHouse native JSON column. It holds the column as the driver's
// chcol.JSON, so a key stored at both a scalar and an object path (db.function and db.function.arg) stays
// two paths that nesting would collapse into one. Read it with Flatten for the flat attribute bag or Nest
// for a nested document; both drop the null paths ClickHouse materializes for a row from its data part's
// shared path schema.
type JSONValue struct {
	column chcol.JSON
}

// NewJSONValue wraps a chcol.JSON a caller holds outside the native scan path.
func NewJSONValue(column chcol.JSON) JSONValue {
	return JSONValue{column: column}
}

// DeserializeClickHouseJSON lets the native driver scan a JSON column straight into the wrapper.
func (v *JSONValue) DeserializeClickHouseJSON(column *chcol.JSON) error {
	v.column = *column
	return nil
}

// Flatten returns the column as a flat map of dotted path to value, the shape of an attribute bag.
// A path whose value is null is skipped.
func (v JSONValue) Flatten() map[string]any {
	flat := make(map[string]any)
	for path, value := range v.column.ValuesByPath() {
		if isNull(value) {
			continue
		}
		flat[path] = flatObject(value)
	}
	return unwrap(flat)
}

// Nest returns the column as a nested document, the shape the logs body is returned to the client in.
// A key stored at both a scalar and an object path collapses here, which Flatten avoids:
// https://github.com/SigNoz/events-pod/issues/8
func (v JSONValue) Nest() map[string]any {
	return unwrap(v.column.NestedMap())
}

// MarshalJSON renders the flat attribute bag, so a reader that stores the scan target without calling
// Flatten or Nest serializes the column instead of the empty struct.
func (v JSONValue) MarshalJSON() ([]byte, error) {
	return json.Marshal(v.Flatten())
}

// flatObject renders a declared JSON sub-path, which the driver scans as a nested chcol.JSON (such as
// scope.attributes), as a flat attribute bag.
func flatObject(value any) any {
	if object, ok := value.(*chcol.JSON); ok && object != nil {
		return JSONValue{column: *object}
	}
	return value
}

func isNull(value any) bool {
	if value == nil {
		return true
	}
	variant, ok := value.(chcol.Variant)
	return ok && variant.Nil()
}

// unwrap resolves the driver's Dynamic and Variant wrappers to the plain types encoding/json decodes to,
// so callers can type-assert the values. A value that JSON cannot carry is returned unchanged.
func unwrap(doc map[string]any) map[string]any {
	out := make(map[string]any, len(doc))
	for key, value := range doc {
		out[key] = unwrapValue(value)
	}
	return out
}

func unwrapValue(value any) any {
	switch v := value.(type) {
	case nil, bool, float64:
		return v
	case string:
		if utf8.ValidString(v) {
			return v
		}
	case int8:
		return float64(v)
	case int16:
		return float64(v)
	case int32:
		return float64(v)
	case int64:
		return float64(v)
	case uint8:
		return float64(v)
	case uint16:
		return float64(v)
	case uint32:
		return float64(v)
	case uint64:
		return float64(v)
	case chcol.Variant:
		return unwrapValue(v.Any())
	case JSONValue:
		return v.Flatten()
	case map[string]any:
		if v == nil {
			return nil
		}
		return unwrap(v)
	case []any:
		if v == nil {
			return nil
		}
		out := make([]any, len(v))
		for i, item := range v {
			out[i] = unwrapValue(item)
		}
		return out
	}

	raw, err := json.Marshal(value)
	if err != nil {
		return value
	}
	var out any
	if err := json.Unmarshal(raw, &out); err != nil {
		return value
	}
	return out
}
