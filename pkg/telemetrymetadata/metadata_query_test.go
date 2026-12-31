package telemetrymetadata

import (
	"context"
	"regexp"
	"testing"
	"time"

	cmock "github.com/SigNoz/clickhouse-go-mock"
	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/flagger/flaggertest"
	"github.com/SigNoz/signoz/pkg/instrumentation/instrumentationtest"
	"github.com/SigNoz/signoz/pkg/telemetrystore"
	"github.com/SigNoz/signoz/pkg/telemetrystore/telemetrystoretest"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/SigNoz/signoz/pkg/valuer"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

type regexMatcher struct {
}

func (m *regexMatcher) Match(expectedSQL, actualSQL string) error {
	re, err := regexp.Compile(expectedSQL)
	if err != nil {
		return err
	}
	if !re.MatchString(actualSQL) {
		return errors.NewInvalidInputf(errors.CodeInvalidInput, "expected query to contain %s, got %s", expectedSQL, actualSQL)
	}
	return nil
}

func TestGetFirstSeenFromMetricMetadata(t *testing.T) {
	mockTelemetryStore := telemetrystoretest.New(telemetrystore.Config{}, &regexMatcher{})
	mock := mockTelemetryStore.Mock()

	metadata := NewTelemetryMetaStore(
		instrumentationtest.New().ToProviderSettings(),
		mockTelemetryStore,
		flaggertest.New(t),
	)

	lookupKeys := []telemetrytypes.MetricMetadataLookupKey{
		{
			MetricName:     "metric1",
			AttributeName:  "attr1",
			AttributeValue: "val1",
		},
		{
			MetricName:     "metric2",
			AttributeName:  "attr2",
			AttributeValue: "val2",
		},
	}

	// ClickHouse tuple syntax is (x, y, z)
	// the structure should lead to:
	// SELECT ... WHERE (metric_name, attr_name, attr_string_value) IN ((?, ?, ?), (?, ?, ?)) ...

	expectedQuery := `SELECT metric_name, attr_name, attr_string_value, min\(first_reported_unix_milli\) AS first_seen FROM signoz_metrics.distributed_metadata WHERE \(metric_name, attr_name, attr_string_value\) IN \(\(\?, \?, \?\), \(\?, \?, \?\)\) GROUP BY metric_name, attr_name, attr_string_value ORDER BY first_seen`

	// Note: regexMatcher uses regexp.MatchString, so we escape parens and ?

	mock.ExpectQuery(expectedQuery).
		WithArgs("metric1", "attr1", "val1", "metric2", "attr2", "val2").
		WillReturnRows(cmock.NewRows([]cmock.ColumnType{
			{Name: "metric_name", Type: "String"},
			{Name: "attr_name", Type: "String"},
			{Name: "attr_string_value", Type: "String"},
			{Name: "first_seen", Type: "UInt64"},
		}, [][]any{
			{"metric1", "attr1", "val1", uint64(1000)},
			{"metric2", "attr2", "val2", uint64(2000)},
		}))

	result, err := metadata.GetFirstSeenFromMetricMetadata(context.Background(), lookupKeys)
	require.NoError(t, err)

	assert.Equal(t, int64(1000), result[lookupKeys[0]])
	assert.Equal(t, int64(2000), result[lookupKeys[1]])

	if err := mock.ExpectationsWereMet(); err != nil {
		t.Errorf("there were unfulfilled expectations: %s", err)
	}
}

func TestGetAllValuesExactNameFirst(t *testing.T) {
	mockTelemetryStore := telemetrystoretest.New(telemetrystore.Config{}, &regexMatcher{})
	mock := mockTelemetryStore.Mock()
	metadata := NewTelemetryMetaStore(instrumentationtest.New().ToProviderSettings(), mockTelemetryStore, flaggertest.New(t))

	boolColumns := []cmock.ColumnType{{Name: "1", Type: "UInt8"}}
	valueColumns := []cmock.ColumnType{{Name: "string_value", Type: "String"}, {Name: "number_value", Type: "Float64"}}

	mock.ExpectQuery(`SELECT 1 FROM .*tag_key = \? AND tag_data_type = \? LIMIT`).
		WithArgs("log.level", "bool", 1).
		WillReturnRows(cmock.NewRows(boolColumns, [][]any{}))
	mock.ExpectQuery(`SELECT DISTINCT string_value, number_value FROM .*tag_key = \? AND tag_data_type <> \? LIMIT`).
		WithArgs("log.level", "bool", 3).
		WillReturnRows(cmock.NewRows(valueColumns, [][]any{{"warn", float64(0)}, {"info", float64(0)}}))
	mock.ExpectQuery(`SELECT 1 FROM .*tag_key = \? AND tag_data_type = \? AND tag_type = \?`).
		WithArgs("level", "bool", "logfield", 1).
		WillReturnRows(cmock.NewRows(boolColumns, [][]any{}))
	mock.ExpectQuery(`SELECT DISTINCT string_value, number_value FROM .*tag_key = \? AND tag_data_type <> \? AND tag_type = \?`).
		WithArgs("level", "bool", "logfield", 3).
		WillReturnRows(cmock.NewRows(valueColumns, [][]any{{"info", float64(0)}, {"debug", float64(0)}}))

	selector := telemetrytypes.NewFieldValueSelectorFromPostableFieldValueParams(telemetrytypes.PostableFieldValueParams{
		Name:                    "log.level",
		PostableFieldKeysParams: telemetrytypes.PostableFieldKeysParams{Signal: telemetrytypes.SignalLogs, Limit: 2},
	})

	values, complete, err := metadata.GetAllValues(context.Background(), valuer.GenerateUUID(), selector)
	require.NoError(t, err)

	assert.Equal(t, []string{"warn", "info"}, values.StringValues)
	assert.False(t, complete)
	assert.NoError(t, mock.ExpectationsWereMet())
}

func TestGetRelatedValuesRunsNoQuery(t *testing.T) {
	testCases := []struct {
		name   string
		params telemetrytypes.PostableFieldValueParams
	}{
		{
			name: "LogsSourceAudit",
			params: telemetrytypes.PostableFieldValueParams{
				Name:          "signoz.audit.principal.email",
				ExistingQuery: "signoz.audit.action = 'delete'",
				PostableFieldKeysParams: telemetrytypes.PostableFieldKeysParams{
					Signal: telemetrytypes.SignalLogs,
					Source: telemetrytypes.SourceAudit,
				},
			},
		},
		{
			name: "MetricsSourceMeter",
			params: telemetrytypes.PostableFieldValueParams{
				Name:          "service.name",
				ExistingQuery: "deployment.environment = 'production'",
				PostableFieldKeysParams: telemetrytypes.PostableFieldKeysParams{
					Signal: telemetrytypes.SignalMetrics,
					Source: telemetrytypes.SourceMeter,
				},
			},
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			mockTelemetryStore := telemetrystoretest.New(telemetrystore.Config{}, &regexMatcher{})
			mock := mockTelemetryStore.Mock()
			metadata := NewTelemetryMetaStore(instrumentationtest.New().ToProviderSettings(), mockTelemetryStore, flaggertest.New(t))

			selector := telemetrytypes.NewFieldValueSelectorFromPostableFieldValueParams(testCase.params)

			values, complete, err := metadata.GetRelatedValues(context.Background(), valuer.GenerateUUID(), selector)
			require.NoError(t, err)
			assert.True(t, complete)
			assert.Empty(t, values)
			assert.NoError(t, mock.ExpectationsWereMet())
		})
	}
}

func TestGetKeysMulti_MetricKeyLookupWindow(t *testing.T) {
	now := time.UnixMilli(1_700_000_000_000)
	since := now.Add(-metricsKeysRecentWindow).UnixMilli()
	columns := []cmock.ColumnType{
		{Name: "name", Type: "String"},
		{Name: "field_context", Type: "String"},
		{Name: "field_data_type", Type: "String"},
		{Name: "priority", Type: "UInt8"},
	}
	type lookup struct {
		query string
		args  []any
		rows  [][]any
	}

	testCases := []struct {
		name      string
		matchType telemetrytypes.FieldSelectorMatchType
		keys      []string
		lookups   []lookup
		expected  []string
	}{
		{
			name:      "Exact_AllReportedRecently",
			matchType: telemetrytypes.FieldSelectorMatchTypeExact,
			keys:      []string{"host.name", "__result"},
			lookups: []lookup{
				{
					query: `metric_name = \?\)\) AND last_reported_unix_milli >= \? GROUP BY`,
					args:  []any{"host.name", "\\_\\_%", "cpu", since, 1001},
					rows:  [][]any{{"host.name", "resource", "Str", uint8(1)}},
				},
			},
			expected: []string{"host.name"},
		},
		{
			name:      "Exact_OneNotReportedRecently",
			matchType: telemetrytypes.FieldSelectorMatchTypeExact,
			keys:      []string{"host.name", "state"},
			lookups: []lookup{
				{
					query: `metric_name = \?\)\) AND last_reported_unix_milli >= \? GROUP BY`,
					args:  []any{"host.name", "\\_\\_%", "cpu", "state", "\\_\\_%", "cpu", since, 1001},
					rows:  [][]any{{"host.name", "resource", "Str", uint8(1)}},
				},
				{
					query: `metric_name = \?\)\) GROUP BY`,
					args:  []any{"state", "\\_\\_%", "cpu", 1001},
					rows:  [][]any{{"state", "point", "Str", uint8(3)}},
				},
			},
			expected: []string{"host.name", "state"},
		},
		{
			name:      "Exact_OnlyInternalNames",
			matchType: telemetrytypes.FieldSelectorMatchTypeExact,
			keys:      []string{"__result"},
			expected:  []string{},
		},
		{
			name:      "Fuzzy_ReadsAllPartitions",
			matchType: telemetrytypes.FieldSelectorMatchTypeFuzzy,
			keys:      []string{"host"},
			lookups: []lookup{
				{
					query: `metric_name = \?\)\) GROUP BY`,
					args:  []any{"%host%", "\\_\\_%", "cpu", 1001},
					rows:  [][]any{{"host.name", "resource", "Str", uint8(1)}},
				},
			},
			expected: []string{"host.name"},
		},
	}
	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			mockTelemetryStore := telemetrystoretest.New(telemetrystore.Config{}, &regexMatcher{})
			mock := mockTelemetryStore.Mock()
			metadata := NewTelemetryMetaStore(instrumentationtest.New().ToProviderSettings(), mockTelemetryStore, flaggertest.New(t))
			metadata.(*telemetryMetaStore).now = func() time.Time { return now }

			selectors := []*telemetrytypes.FieldKeySelector{}
			for _, key := range testCase.keys {
				selectors = append(selectors, &telemetrytypes.FieldKeySelector{
					Name:              key,
					Signal:            telemetrytypes.SignalMetrics,
					SelectorMatchType: testCase.matchType,
					MetricContext:     &telemetrytypes.MetricContext{MetricName: "cpu"},
				})
			}
			for _, lookup := range testCase.lookups {
				mock.ExpectQuery(lookup.query).WithArgs(lookup.args...).WillReturnRows(cmock.NewRows(columns, lookup.rows))
			}

			keys, complete, err := metadata.GetKeysMulti(context.Background(), valuer.GenerateUUID(), selectors)
			require.NoError(t, err)

			names := []string{}
			for name := range keys {
				names = append(names, name)
			}
			assert.ElementsMatch(t, testCase.expected, names)
			assert.True(t, complete)
			assert.NoError(t, mock.ExpectationsWereMet())
		})
	}
}

func TestMergeFieldValues(t *testing.T) {
	testCases := []struct {
		name             string
		limit            int
		values           []*telemetrytypes.TelemetryFieldValues
		expected         *telemetrytypes.TelemetryFieldValues
		expectedComplete bool
	}{
		{
			name:             "BoolValuesOutsideLimit",
			limit:            1,
			values:           []*telemetrytypes.TelemetryFieldValues{{BoolValues: []bool{true, false}}, {StringValues: []string{"a"}}},
			expected:         &telemetrytypes.TelemetryFieldValues{StringValues: []string{"a"}, BoolValues: []bool{true, false}},
			expectedComplete: true,
		},
		{
			name:             "DuplicateAtLimitKeepsComplete",
			limit:            1,
			values:           []*telemetrytypes.TelemetryFieldValues{{StringValues: []string{"prod"}}, {StringValues: []string{"prod"}}},
			expected:         &telemetrytypes.TelemetryFieldValues{StringValues: []string{"prod"}},
			expectedComplete: true,
		},
		{
			name:             "DroppedValueMarksIncomplete",
			limit:            1,
			values:           []*telemetrytypes.TelemetryFieldValues{{StringValues: []string{"prod"}}, {StringValues: []string{"dev"}}},
			expected:         &telemetrytypes.TelemetryFieldValues{StringValues: []string{"prod"}},
			expectedComplete: false,
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			merged, complete := mergeFieldValues(testCase.limit, testCase.values...)
			assert.Equal(t, testCase.expected, merged)
			assert.Equal(t, testCase.expectedComplete, complete)
		})
	}
}
