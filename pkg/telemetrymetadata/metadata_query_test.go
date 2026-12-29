package telemetrymetadata

import (
	"context"
	"math"
	"regexp"
	"testing"

	cmock "github.com/SigNoz/clickhouse-go-mock"
	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/flagger/flaggertest"
	"github.com/SigNoz/signoz/pkg/instrumentation/instrumentationtest"
	"github.com/SigNoz/signoz/pkg/telemetrystore"
	"github.com/SigNoz/signoz/pkg/telemetrystore/telemetrystoretest"
	"github.com/SigNoz/signoz/pkg/types/metrictypes"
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

func TestFetchMeterSourceMetricsTemporalityAndType(t *testing.T) {
	testCases := []struct {
		name       string
		metricName string
		wantQuery  string
		wantArgs   []any
	}{
		{
			name:       "DatapointCount_ReadsReducedSamples",
			metricName: "signoz.meter.metric.datapoint.count",
			wantQuery:  "SELECT metric_name, argMax(temporality, unix_milli) as temporality, any(type) AS type, argMax(is_monotonic, unix_milli) as is_monotonic FROM (SELECT temporality, metric_name, description, unit, type, is_monotonic, labels, fingerprint, unix_milli, last, min, max, sum, count FROM signoz_meter.distributed_samples_agg_1d UNION ALL SELECT temporality, metric_name, description, unit, type, is_monotonic, labels, fingerprint, unix_milli, value AS last, value AS min, value AS max, value AS sum, toUInt64(1) AS count FROM signoz_meter.reduced_samples(start_ms = ?, end_ms = ?)) WHERE metric_name IN (?) GROUP BY metric_name",
			wantArgs:   []any{int64(0), int64(math.MaxInt64), []string{"signoz.meter.metric.datapoint.count"}},
		},
		{
			name:       "OtherMeter_ReadsDailySamplesOnly",
			metricName: "signoz.meter.log.count",
			wantQuery:  "SELECT metric_name, argMax(temporality, unix_milli) as temporality, any(type) AS type, argMax(is_monotonic, unix_milli) as is_monotonic FROM signoz_meter.distributed_samples_agg_1d WHERE metric_name IN (?) GROUP BY metric_name",
			wantArgs:   []any{[]string{"signoz.meter.log.count"}},
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			mockTelemetryStore := telemetrystoretest.New(telemetrystore.Config{}, &regexMatcher{})
			mock := mockTelemetryStore.Mock()
			metadata := NewTelemetryMetaStore(instrumentationtest.New().ToProviderSettings(), mockTelemetryStore, flaggertest.New(t))

			mock.ExpectQuery("^" + regexp.QuoteMeta(testCase.wantQuery) + "$").
				WithArgs(testCase.wantArgs...).
				WillReturnRows(cmock.NewRows([]cmock.ColumnType{
					{Name: "metric_name", Type: "String"},
					{Name: "temporality", Type: "String"},
					{Name: "type", Type: "String"},
					{Name: "is_monotonic", Type: "Bool"},
				}, [][]any{{testCase.metricName, "Delta", "Sum", true}}))

			temporalities, types, err := metadata.(*telemetryMetaStore).fetchMeterSourceMetricsTemporalityAndType(context.Background(), testCase.metricName)
			require.NoError(t, err)
			assert.Equal(t, metrictypes.Delta, temporalities[testCase.metricName])
			assert.Equal(t, metrictypes.SumType, types[testCase.metricName])
			assert.NoError(t, mock.ExpectationsWereMet())
		})
	}
}

func TestGetMeterSourceMetricKeys(t *testing.T) {
	testCases := []struct {
		name          string
		metricContext *telemetrytypes.MetricContext
		wantQuery     string
		wantArgs      []any
	}{
		{
			name:          "DatapointCount_ReadsReducedSamples",
			metricContext: &telemetrytypes.MetricContext{MetricName: "signoz.meter.metric.datapoint.count"},
			wantQuery:     "SELECT DISTINCT arrayJoin(JSONExtractKeys(labels)) as attr_name FROM (SELECT temporality, metric_name, description, unit, type, is_monotonic, labels, fingerprint, unix_milli, last, min, max, sum, count FROM signoz_meter.distributed_samples_agg_1d UNION ALL SELECT temporality, metric_name, description, unit, type, is_monotonic, labels, fingerprint, unix_milli, value AS last, value AS min, value AS max, value AS sum, toUInt64(1) AS count FROM signoz_meter.reduced_samples(start_ms = ?, end_ms = ?)) WHERE ((attr_name LIKE ? AND attr_name NOT LIKE ? AND metric_name = ?)) LIMIT ?",
			wantArgs:      []any{int64(0), int64(math.MaxInt64), "%service%", "\\_\\_%", "signoz.meter.metric.datapoint.count", 1000},
		},
		{
			name:      "NoMetricContext_ReadsReducedSamples",
			wantQuery: "SELECT DISTINCT arrayJoin(JSONExtractKeys(labels)) as attr_name FROM (SELECT temporality, metric_name, description, unit, type, is_monotonic, labels, fingerprint, unix_milli, last, min, max, sum, count FROM signoz_meter.distributed_samples_agg_1d UNION ALL SELECT temporality, metric_name, description, unit, type, is_monotonic, labels, fingerprint, unix_milli, value AS last, value AS min, value AS max, value AS sum, toUInt64(1) AS count FROM signoz_meter.reduced_samples(start_ms = ?, end_ms = ?)) WHERE ((attr_name LIKE ? AND attr_name NOT LIKE ?)) LIMIT ?",
			wantArgs:  []any{int64(0), int64(math.MaxInt64), "%service%", "\\_\\_%", 1000},
		},
		{
			name:          "DatapointNamespace_ReadsReducedSamples",
			metricContext: &telemetrytypes.MetricContext{MetricNamespace: "signoz.meter.metric"},
			wantQuery:     "SELECT DISTINCT arrayJoin(JSONExtractKeys(labels)) as attr_name FROM (SELECT temporality, metric_name, description, unit, type, is_monotonic, labels, fingerprint, unix_milli, last, min, max, sum, count FROM signoz_meter.distributed_samples_agg_1d UNION ALL SELECT temporality, metric_name, description, unit, type, is_monotonic, labels, fingerprint, unix_milli, value AS last, value AS min, value AS max, value AS sum, toUInt64(1) AS count FROM signoz_meter.reduced_samples(start_ms = ?, end_ms = ?)) WHERE ((attr_name LIKE ? AND attr_name NOT LIKE ? AND metric_name LIKE ?)) LIMIT ?",
			wantArgs:      []any{int64(0), int64(math.MaxInt64), "%service%", "\\_\\_%", "signoz.meter.metric%", 1000},
		},
		{
			name:          "OtherMeter_ReadsDailySamplesOnly",
			metricContext: &telemetrytypes.MetricContext{MetricName: "signoz.meter.log.count"},
			wantQuery:     "SELECT DISTINCT arrayJoin(JSONExtractKeys(labels)) as attr_name FROM signoz_meter.distributed_samples_agg_1d WHERE ((attr_name LIKE ? AND attr_name NOT LIKE ? AND metric_name = ?)) LIMIT ?",
			wantArgs:      []any{"%service%", "\\_\\_%", "signoz.meter.log.count", 1000},
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			mockTelemetryStore := telemetrystoretest.New(telemetrystore.Config{}, &regexMatcher{})
			mock := mockTelemetryStore.Mock()
			metadata := NewTelemetryMetaStore(instrumentationtest.New().ToProviderSettings(), mockTelemetryStore, flaggertest.New(t))

			mock.ExpectQuery("^" + regexp.QuoteMeta(testCase.wantQuery) + "$").
				WithArgs(testCase.wantArgs...).
				WillReturnRows(cmock.NewRows([]cmock.ColumnType{{Name: "attr_name", Type: "String"}}, [][]any{{"service.name"}}))

			keys, _, err := metadata.(*telemetryMetaStore).getMeterSourceMetricKeys(context.Background(), []*telemetrytypes.FieldKeySelector{{
				Name:          "service",
				MetricContext: testCase.metricContext,
			}})
			require.NoError(t, err)
			require.Len(t, keys, 1)
			assert.Equal(t, "service.name", keys[0].Name)
			assert.NoError(t, mock.ExpectationsWereMet())
		})
	}
}

func TestGetMeterSourceMetricFieldValues(t *testing.T) {
	testCases := []struct {
		name          string
		metricContext *telemetrytypes.MetricContext
		wantQuery     string
		wantArgs      []any
	}{
		{
			name:          "DatapointCount_ReadsReducedSamples",
			metricContext: &telemetrytypes.MetricContext{MetricName: "signoz.meter.metric.datapoint.count"},
			wantQuery:     "SELECT DISTINCT arrayJoin(JSONExtractKeysAndValues(labels, 'String')) AS attr FROM (SELECT temporality, metric_name, description, unit, type, is_monotonic, labels, fingerprint, unix_milli, last, min, max, sum, count FROM signoz_meter.distributed_samples_agg_1d UNION ALL SELECT temporality, metric_name, description, unit, type, is_monotonic, labels, fingerprint, unix_milli, value AS last, value AS min, value AS max, value AS sum, toUInt64(1) AS count FROM signoz_meter.reduced_samples(start_ms = ?, end_ms = ?)) WHERE attr.1 = ? AND attr.1 NOT LIKE ? AND metric_name = ? AND attr.2 <> ? LIMIT ?",
			wantArgs:      []any{int64(0), int64(math.MaxInt64), "service.name", "\\_\\_%", "signoz.meter.metric.datapoint.count", "", 51},
		},
		{
			name:      "NoMetricContext_ReadsReducedSamples",
			wantQuery: "SELECT DISTINCT arrayJoin(JSONExtractKeysAndValues(labels, 'String')) AS attr FROM (SELECT temporality, metric_name, description, unit, type, is_monotonic, labels, fingerprint, unix_milli, last, min, max, sum, count FROM signoz_meter.distributed_samples_agg_1d UNION ALL SELECT temporality, metric_name, description, unit, type, is_monotonic, labels, fingerprint, unix_milli, value AS last, value AS min, value AS max, value AS sum, toUInt64(1) AS count FROM signoz_meter.reduced_samples(start_ms = ?, end_ms = ?)) WHERE attr.1 = ? AND attr.1 NOT LIKE ? AND attr.2 <> ? LIMIT ?",
			wantArgs:  []any{int64(0), int64(math.MaxInt64), "service.name", "\\_\\_%", "", 51},
		},
		{
			name:          "DatapointNamespace_ReadsReducedSamples",
			metricContext: &telemetrytypes.MetricContext{MetricNamespace: "signoz.meter.metric"},
			wantQuery:     "SELECT DISTINCT arrayJoin(JSONExtractKeysAndValues(labels, 'String')) AS attr FROM (SELECT temporality, metric_name, description, unit, type, is_monotonic, labels, fingerprint, unix_milli, last, min, max, sum, count FROM signoz_meter.distributed_samples_agg_1d UNION ALL SELECT temporality, metric_name, description, unit, type, is_monotonic, labels, fingerprint, unix_milli, value AS last, value AS min, value AS max, value AS sum, toUInt64(1) AS count FROM signoz_meter.reduced_samples(start_ms = ?, end_ms = ?)) WHERE attr.1 = ? AND attr.1 NOT LIKE ? AND metric_name LIKE ? AND attr.2 <> ? LIMIT ?",
			wantArgs:      []any{int64(0), int64(math.MaxInt64), "service.name", "\\_\\_%", "signoz.meter.metric%", "", 51},
		},
		{
			name:          "OtherMeter_ReadsDailySamplesOnly",
			metricContext: &telemetrytypes.MetricContext{MetricName: "signoz.meter.log.count"},
			wantQuery:     "SELECT DISTINCT arrayJoin(JSONExtractKeysAndValues(labels, 'String')) AS attr FROM signoz_meter.distributed_samples_agg_1d WHERE attr.1 = ? AND attr.1 NOT LIKE ? AND metric_name = ? AND attr.2 <> ? LIMIT ?",
			wantArgs:      []any{"service.name", "\\_\\_%", "signoz.meter.log.count", "", 51},
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			mockTelemetryStore := telemetrystoretest.New(telemetrystore.Config{}, &regexMatcher{})
			mock := mockTelemetryStore.Mock()
			metadata := NewTelemetryMetaStore(instrumentationtest.New().ToProviderSettings(), mockTelemetryStore, flaggertest.New(t))

			mock.ExpectQuery("^" + regexp.QuoteMeta(testCase.wantQuery) + "$").
				WithArgs(testCase.wantArgs...).
				WillReturnRows(cmock.NewRows([]cmock.ColumnType{{Name: "attr", Type: "Array(String)"}}, [][]any{{[]string{"service.name", "reduction-e2e"}}}))

			values, _, err := metadata.(*telemetryMetaStore).getMeterSourceMetricFieldValues(context.Background(), &telemetrytypes.FieldValueSelector{
				FieldKeySelector: &telemetrytypes.FieldKeySelector{
					Name:          "service.name",
					MetricContext: testCase.metricContext,
				},
			})
			require.NoError(t, err)
			assert.Equal(t, []string{"reduction-e2e"}, values.StringValues)
			assert.NoError(t, mock.ExpectationsWereMet())
		})
	}
}
