package metricstelemetryschema

import (
	"context"
	"github.com/SigNoz/signoz/pkg/querybuilder"
	"testing"

	qbtypes "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/huandu/go-sqlbuilder"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestConditionFor(t *testing.T) {
	ctx := context.Background()

	testCases := []struct {
		name          string
		key           telemetrytypes.TelemetryFieldKey
		operator      qbtypes.FilterOperator
		value         any
		expectedSQL   string
		expectedArgs  []any
		expectedError error
	}{
		{
			name: "Equal operator - string",
			key: telemetrytypes.TelemetryFieldKey{
				Name:         "metric_name",
				FieldContext: telemetrytypes.FieldContextMetric,
			},
			operator:      qbtypes.FilterOperatorEqual,
			value:         "http.server.duration",
			expectedSQL:   "metric_name = ?",
			expectedArgs:  []any{"http.server.duration"},
			expectedError: nil,
		},
		{
			name: "In operator - long list",
			key: telemetrytypes.TelemetryFieldKey{
				Name:         "pod",
				FieldContext: telemetrytypes.FieldContextAttribute,
			},
			operator:     qbtypes.FilterOperatorIn,
			value:        []any{"a1", "a2", "a3", "a4", "a5", "a6", "a7", "a8", "a9", "a10", "a11"},
			expectedSQL:  "JSONExtractString(labels, 'pod') IN (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
			expectedArgs: []any{"a1", "a2", "a3", "a4", "a5", "a6", "a7", "a8", "a9", "a10", "a11"},
		},
		{
			name: "Not In operator - long list",
			key: telemetrytypes.TelemetryFieldKey{
				Name:         "pod",
				FieldContext: telemetrytypes.FieldContextAttribute,
			},
			operator:     qbtypes.FilterOperatorNotIn,
			value:        []any{"a1", "a2", "a3", "a4", "a5", "a6", "a7", "a8", "a9", "a10", "a11"},
			expectedSQL:  "JSONExtractString(labels, 'pod') NOT IN (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
			expectedArgs: []any{"a1", "a2", "a3", "a4", "a5", "a6", "a7", "a8", "a9", "a10", "a11"},
		},
		{
			name: "Not Equal operator - metric_name",
			key: telemetrytypes.TelemetryFieldKey{
				Name:         "metric_name",
				FieldContext: telemetrytypes.FieldContextMetric,
			},
			operator:      qbtypes.FilterOperatorNotEqual,
			value:         "http.server.duration",
			expectedSQL:   "metric_name <> ?",
			expectedArgs:  []any{"http.server.duration"},
			expectedError: nil,
		},
		{
			name: "Like operator - metric_name",
			key: telemetrytypes.TelemetryFieldKey{
				Name:         "metric_name",
				FieldContext: telemetrytypes.FieldContextMetric,
			},
			operator:      qbtypes.FilterOperatorLike,
			value:         "%error%",
			expectedSQL:   "metric_name LIKE ?",
			expectedArgs:  []any{"%error%"},
			expectedError: nil,
		},
		{
			name: "Not Like operator - metric_name",
			key: telemetrytypes.TelemetryFieldKey{
				Name:         "metric_name",
				FieldContext: telemetrytypes.FieldContextMetric,
			},
			operator:      qbtypes.FilterOperatorNotLike,
			value:         "%error%",
			expectedSQL:   "metric_name NOT LIKE ?",
			expectedArgs:  []any{"%error%"},
			expectedError: nil,
		},
		{
			name: "ILike operator - string label",
			key: telemetrytypes.TelemetryFieldKey{
				Name:          "user.id",
				FieldContext:  telemetrytypes.FieldContextResource,
				FieldDataType: telemetrytypes.FieldDataTypeString,
			},
			operator:      qbtypes.FilterOperatorILike,
			value:         "%admin%",
			expectedSQL:   "LOWER(JSONExtractString(labels, 'user.id')) LIKE LOWER(?)",
			expectedArgs:  []any{"%admin%"},
			expectedError: nil,
		},
		{
			name: "Not ILike operator - string label",
			key: telemetrytypes.TelemetryFieldKey{
				Name:          "user.id",
				FieldContext:  telemetrytypes.FieldContextResource,
				FieldDataType: telemetrytypes.FieldDataTypeString,
			},
			operator:      qbtypes.FilterOperatorNotILike,
			value:         "%admin%",
			expectedSQL:   "LOWER(JSONExtractString(labels, 'user.id')) NOT LIKE LOWER(?)",
			expectedArgs:  []any{"%admin%"},
			expectedError: nil,
		},
		{
			name: "Contains operator - string label",
			key: telemetrytypes.TelemetryFieldKey{
				Name:          "user.id",
				FieldContext:  telemetrytypes.FieldContextResource,
				FieldDataType: telemetrytypes.FieldDataTypeString,
			},
			operator:      qbtypes.FilterOperatorContains,
			value:         "admin",
			expectedSQL:   "LOWER(JSONExtractString(labels, 'user.id')) LIKE LOWER(?)",
			expectedArgs:  []any{"%admin%"},
			expectedError: nil,
		},
		{
			name: "In operator - metric_name",
			key: telemetrytypes.TelemetryFieldKey{
				Name:         "metric_name",
				FieldContext: telemetrytypes.FieldContextMetric,
			},
			operator:      qbtypes.FilterOperatorIn,
			value:         []any{"http.server.duration", "http.server.request.duration", "http.server.response.duration"},
			expectedSQL:   "(metric_name = ? OR metric_name = ? OR metric_name = ?)",
			expectedArgs:  []any{"http.server.duration", "http.server.request.duration", "http.server.response.duration"},
			expectedError: nil,
		},
		{
			name: "In operator - invalid value",
			key: telemetrytypes.TelemetryFieldKey{
				Name:         "metric_name",
				FieldContext: telemetrytypes.FieldContextMetric,
			},
			operator:      qbtypes.FilterOperatorIn,
			value:         "error",
			expectedSQL:   "",
			expectedError: qbtypes.ErrInValues,
		},
		{
			name: "Contains operator - string attribute",
			key: telemetrytypes.TelemetryFieldKey{
				Name:          "user.id",
				FieldContext:  telemetrytypes.FieldContextAttribute,
				FieldDataType: telemetrytypes.FieldDataTypeString,
			},
			operator:      qbtypes.FilterOperatorContains,
			value:         521509198310,
			expectedSQL:   "LOWER(JSONExtractString(labels, 'user.id')) LIKE LOWER(?)",
			expectedArgs:  []any{"%521509198310%"},
			expectedError: nil,
		},
		{
			name: "Not In operator - metric_name",
			key: telemetrytypes.TelemetryFieldKey{
				Name:         "metric_name",
				FieldContext: telemetrytypes.FieldContextMetric,
			},
			operator:      qbtypes.FilterOperatorNotIn,
			value:         []any{"debug", "info", "trace"},
			expectedSQL:   "(metric_name <> ? AND metric_name <> ? AND metric_name <> ?)",
			expectedArgs:  []any{"debug", "info", "trace"},
			expectedError: nil,
		},
		{
			name: "Exists operator - string field",
			key: telemetrytypes.TelemetryFieldKey{
				Name:         "metric_name",
				FieldContext: telemetrytypes.FieldContextMetric,
			},
			operator:      qbtypes.FilterOperatorExists,
			value:         nil,
			expectedSQL:   "true",
			expectedError: nil,
		},
		{
			name: "Not Exists operator - string field",
			key: telemetrytypes.TelemetryFieldKey{
				Name:         "metric_name",
				FieldContext: telemetrytypes.FieldContextMetric,
			},
			operator:      qbtypes.FilterOperatorNotExists,
			value:         nil,
			expectedSQL:   "false",
			expectedError: nil,
		},
		{
			name: "Exists operator - type",
			key: telemetrytypes.TelemetryFieldKey{
				Name:         "type",
				FieldContext: telemetrytypes.FieldContextMetric,
			},
			operator:      qbtypes.FilterOperatorExists,
			value:         nil,
			expectedSQL:   "true",
			expectedError: nil,
		},
		{
			name: "Exists operator - string label",
			key: telemetrytypes.TelemetryFieldKey{
				Name:          "user.id",
				FieldContext:  telemetrytypes.FieldContextResource,
				FieldDataType: telemetrytypes.FieldDataTypeString,
			},
			operator:      qbtypes.FilterOperatorExists,
			value:         nil,
			expectedSQL:   "has(JSONExtractKeys(labels), 'user.id')",
			expectedError: nil,
		},
		{
			name: "Not Exists operator - string label",
			key: telemetrytypes.TelemetryFieldKey{
				Name:          "user.id",
				FieldContext:  telemetrytypes.FieldContextResource,
				FieldDataType: telemetrytypes.FieldDataTypeString,
			},
			operator:      qbtypes.FilterOperatorNotExists,
			value:         nil,
			expectedSQL:   "not has(JSONExtractKeys(labels), 'user.id')",
			expectedError: nil,
		},
		{
			name: "Non-existent column",
			key: telemetrytypes.TelemetryFieldKey{
				Name:         "nonexistent_field",
				FieldContext: telemetrytypes.FieldContextMetric,
			},
			operator:      qbtypes.FilterOperatorEqual,
			value:         "value",
			expectedSQL:   "",
			expectedError: qbtypes.ErrColumnNotFound,
		},
		{
			name: "Equal operator - bool label casts the JSON read to Bool",
			key: telemetrytypes.TelemetryFieldKey{
				Name:          "success",
				FieldContext:  telemetrytypes.FieldContextAttribute,
				FieldDataType: telemetrytypes.FieldDataTypeBool,
			},
			operator:      qbtypes.FilterOperatorEqual,
			value:         true,
			expectedSQL:   "accurateCastOrNull(JSONExtractString(labels, 'success'), 'Bool') = ?",
			expectedArgs:  []any{true},
			expectedError: nil,
		},
		{
			name: "Not Equal operator - bool label casts the JSON read to Bool",
			key: telemetrytypes.TelemetryFieldKey{
				Name:          "success",
				FieldContext:  telemetrytypes.FieldContextAttribute,
				FieldDataType: telemetrytypes.FieldDataTypeBool,
			},
			operator:      qbtypes.FilterOperatorNotEqual,
			value:         false,
			expectedSQL:   "accurateCastOrNull(JSONExtractString(labels, 'success'), 'Bool') <> ?",
			expectedArgs:  []any{false},
			expectedError: nil,
		},
		{
			name: "Equal operator - bool value on a label the metadata calls a string",
			key: telemetrytypes.TelemetryFieldKey{
				Name:          "success",
				FieldContext:  telemetrytypes.FieldContextAttribute,
				FieldDataType: telemetrytypes.FieldDataTypeString,
			},
			operator:      qbtypes.FilterOperatorEqual,
			value:         true,
			expectedSQL:   "accurateCastOrNull(JSONExtractString(labels, 'success'), 'Bool') = ?",
			expectedArgs:  []any{true},
			expectedError: nil,
		},
		{
			name: "In operator - all-bool set casts the JSON read to Bool",
			key: telemetrytypes.TelemetryFieldKey{
				Name:          "success",
				FieldContext:  telemetrytypes.FieldContextAttribute,
				FieldDataType: telemetrytypes.FieldDataTypeBool,
			},
			operator:      qbtypes.FilterOperatorIn,
			value:         []any{true, false},
			expectedSQL:   "(accurateCastOrNull(JSONExtractString(labels, 'success'), 'Bool') = ? OR accurateCastOrNull(JSONExtractString(labels, 'success'), 'Bool') = ?)",
			expectedArgs:  []any{true, false},
			expectedError: nil,
		},
		{
			name: "In operator - a mixed set casts each value on its own",
			key: telemetrytypes.TelemetryFieldKey{
				Name:          "success",
				FieldContext:  telemetrytypes.FieldContextAttribute,
				FieldDataType: telemetrytypes.FieldDataTypeBool,
			},
			operator:      qbtypes.FilterOperatorIn,
			value:         []any{true, "maybe"},
			expectedSQL:   "(accurateCastOrNull(JSONExtractString(labels, 'success'), 'Bool') = ? OR JSONExtractString(labels, 'success') = ?)",
			expectedArgs:  []any{true, "maybe"},
			expectedError: nil,
		},
		{
			name: "Greater Than operator - a numeric column is compared without a cast",
			key: telemetrytypes.TelemetryFieldKey{
				Name:         "unix_milli",
				FieldContext: telemetrytypes.FieldContextMetric,
			},
			operator:      qbtypes.FilterOperatorGreaterThan,
			value:         float64(1747947419000),
			expectedSQL:   "unix_milli > ?",
			expectedArgs:  []any{float64(1747947419000)},
			expectedError: nil,
		},
		{
			name: "Equal operator - the is_monotonic column is already Bool, no cast",
			key: telemetrytypes.TelemetryFieldKey{
				Name:         "is_monotonic",
				FieldContext: telemetrytypes.FieldContextMetric,
			},
			operator:      qbtypes.FilterOperatorEqual,
			value:         true,
			expectedSQL:   "is_monotonic = ?",
			expectedArgs:  []any{true},
			expectedError: nil,
		},
		{
			name: "Between operator - the bounds cast the JSON read to Float64",
			key: telemetrytypes.TelemetryFieldKey{
				Name:          "latency",
				FieldContext:  telemetrytypes.FieldContextAttribute,
				FieldDataType: telemetrytypes.FieldDataTypeFloat64,
			},
			operator:      qbtypes.FilterOperatorBetween,
			value:         []any{float64(10), float64(20)},
			expectedSQL:   "toFloat64OrNull(JSONExtractString(labels, 'latency')) BETWEEN ? AND ?",
			expectedArgs:  []any{float64(10), float64(20)},
			expectedError: nil,
		},
		{
			name: "Between operator - a numeric column is compared without a cast",
			key: telemetrytypes.TelemetryFieldKey{
				Name:         "unix_milli",
				FieldContext: telemetrytypes.FieldContextMetric,
			},
			operator:      qbtypes.FilterOperatorBetween,
			value:         []any{float64(1747947419000), float64(1747947429000)},
			expectedSQL:   "unix_milli BETWEEN ? AND ?",
			expectedArgs:  []any{float64(1747947419000), float64(1747947429000)},
			expectedError: nil,
		},
	}

	storage := NewStorage()

	for _, tc := range testCases {
		sb := sqlbuilder.NewSelectBuilder()
		t.Run(tc.name, func(t *testing.T) {
			cond, _, err := querybuilder.Conditions(ctx, qbtypes.QueryInfo{}, storage, &tc.key, tc.operator, tc.value, map[string][]*telemetrytypes.TelemetryFieldKey{tc.key.Name: {&tc.key}}, false, sb)
			sb.Where(cond...)

			if tc.expectedError != nil {
				assert.Equal(t, tc.expectedError, err)
			} else {
				require.NoError(t, err)
				sql, args := sb.BuildWithFlavor(sqlbuilder.ClickHouse)
				assert.Contains(t, sql, tc.expectedSQL)
				assert.Equal(t, tc.expectedArgs, args)
			}
		})
	}
}

func TestConditionForMultipleKeys(t *testing.T) {
	ctx := context.Background()

	testCases := []struct {
		name          string
		keys          []telemetrytypes.TelemetryFieldKey
		operator      qbtypes.FilterOperator
		value         any
		expectedSQL   string
		expectedArgs  []any
		expectedError error
	}{
		{
			name: "Equal operator - string",
			keys: []telemetrytypes.TelemetryFieldKey{
				{
					Name:         "metric_name",
					FieldContext: telemetrytypes.FieldContextMetric,
				},
				{
					Name:         "type",
					FieldContext: telemetrytypes.FieldContextMetric,
				},
			},
			operator:      qbtypes.FilterOperatorEqual,
			value:         "error message",
			expectedSQL:   "metric_name = ? AND type = ?",
			expectedArgs:  []any{"error message", "error message"},
			expectedError: nil,
		},
	}

	storage := NewStorage()

	for _, tc := range testCases {
		sb := sqlbuilder.NewSelectBuilder()
		t.Run(tc.name, func(t *testing.T) {
			var err error
			for _, key := range tc.keys {
				cond, _, err := querybuilder.Conditions(ctx, qbtypes.QueryInfo{}, storage, &key, tc.operator, tc.value, map[string][]*telemetrytypes.TelemetryFieldKey{key.Name: {&key}}, false, sb)
				sb.Where(cond...)
				if err != nil {
					t.Fatalf("Error getting condition for key %s: %v", key.Name, err)
				}
			}

			if tc.expectedError != nil {
				assert.Equal(t, tc.expectedError, err)
			} else {
				require.NoError(t, err)
				sql, _ := sb.BuildWithFlavor(sqlbuilder.ClickHouse)
				assert.Contains(t, sql, tc.expectedSQL)
			}
		})
	}
}

func TestConditionForKeyNotInMetadata(t *testing.T) {
	ctx := context.Background()

	testCases := []struct {
		name        string
		key         telemetrytypes.TelemetryFieldKey
		fieldKeys   map[string][]*telemetrytypes.TelemetryFieldKey
		operator    qbtypes.FilterOperator
		value       any
		expectedSQL []string
		expectWarn  bool
	}{
		{
			name:        "intrinsic metric_name full-text resolves without warning",
			key:         telemetrytypes.TelemetryFieldKey{Name: "metric_name", FieldContext: telemetrytypes.FieldContextMetric},
			fieldKeys:   map[string][]*telemetrytypes.TelemetryFieldKey{},
			operator:    qbtypes.FilterOperatorRegexp,
			value:       "k8s",
			expectedSQL: []string{"match(metric_name, ?)"},
			expectWarn:  false,
		},
		{
			name:        "unknown label resolves to labels extract with a typo warning",
			key:         telemetrytypes.TelemetryFieldKey{Name: "foo", FieldContext: telemetrytypes.FieldContextUnspecified},
			fieldKeys:   map[string][]*telemetrytypes.TelemetryFieldKey{},
			operator:    qbtypes.FilterOperatorEqual,
			value:       "bar",
			expectedSQL: []string{"JSONExtractString(labels, 'foo') = ?"},
			expectWarn:  true,
		},
		{
			name:        "context prefix that may be part of the name tries both readings",
			key:         telemetrytypes.TelemetryFieldKey{Name: "a.b.c", FieldContext: telemetrytypes.FieldContextScope},
			fieldKeys:   map[string][]*telemetrytypes.TelemetryFieldKey{},
			operator:    qbtypes.FilterOperatorEqual,
			value:       "x",
			expectedSQL: []string{"JSONExtractString(labels, 'a.b.c') = ?", "JSONExtractString(labels, 'scope.a.b.c') = ?"},
			expectWarn:  true,
		},
		{
			name:        "unresolved metric-context name is treated as a label prefix",
			key:         telemetrytypes.TelemetryFieldKey{Name: "foo", FieldContext: telemetrytypes.FieldContextMetric},
			fieldKeys:   map[string][]*telemetrytypes.TelemetryFieldKey{},
			operator:    qbtypes.FilterOperatorEqual,
			value:       "bar",
			expectedSQL: []string{"JSONExtractString(labels, 'foo') = ?", "JSONExtractString(labels, 'metric.foo') = ?"},
			expectWarn:  true,
		},
		{
			name: "known label under a mismatched context collapses without warning",
			key:  telemetrytypes.TelemetryFieldKey{Name: "region", FieldContext: telemetrytypes.FieldContextResource},
			fieldKeys: map[string][]*telemetrytypes.TelemetryFieldKey{
				"region": {{Name: "region", FieldContext: telemetrytypes.FieldContextAttribute, FieldDataType: telemetrytypes.FieldDataTypeString}},
			},
			operator:    qbtypes.FilterOperatorEqual,
			value:       "us",
			expectedSQL: []string{"JSONExtractString(labels, 'region') = ?"},
			expectWarn:  false,
		},
	}

	storage := NewStorage()

	for _, tc := range testCases {
		t.Run(tc.name, func(t *testing.T) {
			sb := sqlbuilder.NewSelectBuilder()
			cond, warnings, err := querybuilder.Conditions(ctx, qbtypes.QueryInfo{}, storage, &tc.key, tc.operator, tc.value, tc.fieldKeys, false, sb)
			require.NoError(t, err)
			sb.Where(cond...)
			sql, _ := sb.BuildWithFlavor(sqlbuilder.ClickHouse)
			for _, want := range tc.expectedSQL {
				assert.Contains(t, sql, want)
			}
			if tc.expectWarn {
				assert.NotEmpty(t, warnings)
			} else {
				assert.Empty(t, warnings)
			}
		})
	}
}
