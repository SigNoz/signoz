package telemetrymetadata

import (
	"context"
	"regexp"
	"testing"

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

func TestGetAuditKeys_UnspecifiedContextDiscoversAllAndMergesIntrinsics(t *testing.T) {
	mockTelemetryStore := telemetrystoretest.New(telemetrystore.Config{}, &regexMatcher{})
	mock := mockTelemetryStore.Mock()
	metadata := NewTelemetryMetaStore(instrumentationtest.New().ToProviderSettings(), mockTelemetryStore, flaggertest.New(t))

	mock.ExpectQuery(`SELECT distinctJSONPathsAndTypes\(attributes\), distinctJSONPathsAndTypes\(scope\.attributes\) FROM signoz_audit\.distributed_logs$`).
		WillReturnRows(cmock.NewRows(
			[]cmock.ColumnType{
				{Name: "attr_paths", Type: "Map(String, Array(String))"},
				{Name: "scope_paths", Type: "Map(String, Array(String))"},
			},
			[][]any{{
				map[string][]string{
					"signoz.audit.verb":         {"LowCardinality(String)"},
					"http.response.status_code": {"Int64", "Float64"},
					"signoz.audit.dry_run":      {"Nullable(Bool)"},
				},
				map[string][]string{
					"scope.custom": {"String"},
				},
			}},
		))

	mock.ExpectQuery(`SELECT DISTINCT arrayJoin\(JSONExtractKeys\(labels\)\) AS tag_key FROM signoz_audit\.distributed_logs_resource LIMIT \?`).
		WithArgs(1001).
		WillReturnRows(cmock.NewRows(
			[]cmock.ColumnType{{Name: "tag_key", Type: "String"}},
			[][]any{{"signoz.resource.kind"}, {"service.name"}},
		))

	selector := telemetrytypes.NewFieldKeySelectorFromPostableFieldKeysParams(telemetrytypes.PostableFieldKeysParams{
		Signal: telemetrytypes.SignalLogs,
		Source: telemetrytypes.SourceAudit,
	})

	keys, complete, err := metadata.GetKeys(context.Background(), valuer.GenerateUUID(), selector)
	require.NoError(t, err)
	assert.True(t, complete)

	require.Len(t, keys["signoz.audit.verb"], 1)
	assert.Equal(t, telemetrytypes.FieldContextAttribute, keys["signoz.audit.verb"][0].FieldContext)
	assert.Equal(t, telemetrytypes.FieldDataTypeString, keys["signoz.audit.verb"][0].FieldDataType)

	require.Len(t, keys["http.response.status_code"], 1)
	assert.Equal(t, telemetrytypes.FieldContextAttribute, keys["http.response.status_code"][0].FieldContext)
	assert.Equal(t, telemetrytypes.FieldDataTypeNumber, keys["http.response.status_code"][0].FieldDataType)

	require.Len(t, keys["signoz.audit.dry_run"], 1)
	assert.Equal(t, telemetrytypes.FieldContextAttribute, keys["signoz.audit.dry_run"][0].FieldContext)
	assert.Equal(t, telemetrytypes.FieldDataTypeBool, keys["signoz.audit.dry_run"][0].FieldDataType)

	require.Len(t, keys["scope.custom"], 1)
	assert.Equal(t, telemetrytypes.FieldContextScope, keys["scope.custom"][0].FieldContext)

	require.Len(t, keys["signoz.resource.kind"], 1)
	assert.Equal(t, telemetrytypes.FieldContextResource, keys["signoz.resource.kind"][0].FieldContext)
	assert.Equal(t, telemetrytypes.FieldDataTypeString, keys["signoz.resource.kind"][0].FieldDataType)

	require.Len(t, keys["event_name"], 1)
	assert.Equal(t, telemetrytypes.FieldContextLog, keys["event_name"][0].FieldContext)

	require.Len(t, keys["scope.name"], 1)
	assert.Equal(t, telemetrytypes.FieldContextScope, keys["scope.name"][0].FieldContext)
	require.Len(t, keys["scope.version"], 1)
	assert.Equal(t, telemetrytypes.FieldContextScope, keys["scope.version"][0].FieldContext)

	assert.NoError(t, mock.ExpectationsWereMet())
}

func TestGetAuditKeys_ContextAndDataTypeFiltering(t *testing.T) {
	t.Run("LogContextSkipsClickHouse", func(t *testing.T) {
		mockTelemetryStore := telemetrystoretest.New(telemetrystore.Config{}, &regexMatcher{})
		mock := mockTelemetryStore.Mock()
		metadata := NewTelemetryMetaStore(instrumentationtest.New().ToProviderSettings(), mockTelemetryStore, flaggertest.New(t))

		selector := telemetrytypes.NewFieldKeySelectorFromPostableFieldKeysParams(telemetrytypes.PostableFieldKeysParams{
			Signal:       telemetrytypes.SignalLogs,
			Source:       telemetrytypes.SourceAudit,
			FieldContext: telemetrytypes.FieldContextLog,
			SearchText:   "event",
		})

		keys, complete, err := metadata.GetKeys(context.Background(), valuer.GenerateUUID(), selector)
		require.NoError(t, err)
		assert.True(t, complete)
		require.Len(t, keys, 1)
		assert.Contains(t, keys, "event_name")
		assert.NoError(t, mock.ExpectationsWereMet())
	})

	t.Run("NumberDataTypeSkipsResourceTable", func(t *testing.T) {
		mockTelemetryStore := telemetrystoretest.New(telemetrystore.Config{}, &regexMatcher{})
		mock := mockTelemetryStore.Mock()
		metadata := NewTelemetryMetaStore(instrumentationtest.New().ToProviderSettings(), mockTelemetryStore, flaggertest.New(t))

		mock.ExpectQuery(`SELECT distinctJSONPathsAndTypes\(attributes\), distinctJSONPathsAndTypes\(scope\.attributes\) FROM signoz_audit\.distributed_logs$`).
			WillReturnRows(cmock.NewRows(
				[]cmock.ColumnType{
					{Name: "attr_paths", Type: "Map(String, Array(String))"},
					{Name: "scope_paths", Type: "Map(String, Array(String))"},
				},
				[][]any{{
					map[string][]string{
						"signoz.audit.verb":         {"String"},
						"http.response.status_code": {"Int64"},
					},
					map[string][]string{},
				}},
			))

		selector := telemetrytypes.NewFieldKeySelectorFromPostableFieldKeysParams(telemetrytypes.PostableFieldKeysParams{
			Signal:        telemetrytypes.SignalLogs,
			Source:        telemetrytypes.SourceAudit,
			FieldDataType: telemetrytypes.FieldDataTypeNumber,
		})

		keys, complete, err := metadata.GetKeys(context.Background(), valuer.GenerateUUID(), selector)
		require.NoError(t, err)
		assert.True(t, complete)
		assert.Contains(t, keys, "http.response.status_code")
		assert.Contains(t, keys, "severity_number")
		assert.NotContains(t, keys, "signoz.audit.verb")
		assert.NoError(t, mock.ExpectationsWereMet())
	})

	t.Run("LimitTruncationMarksIncompleteAndKeepsIntrinsics", func(t *testing.T) {
		mockTelemetryStore := telemetrystoretest.New(telemetrystore.Config{}, &regexMatcher{})
		mock := mockTelemetryStore.Mock()
		metadata := NewTelemetryMetaStore(instrumentationtest.New().ToProviderSettings(), mockTelemetryStore, flaggertest.New(t))

		mock.ExpectQuery(`SELECT distinctJSONPathsAndTypes\(attributes\) FROM signoz_audit\.distributed_logs$`).
			WillReturnRows(cmock.NewRows(
				[]cmock.ColumnType{{Name: "attr_paths", Type: "Map(String, Array(String))"}},
				[][]any{{
					map[string][]string{
						"a.key": {"String"},
						"b.key": {"String"},
					},
				}},
			))

		selector := telemetrytypes.NewFieldKeySelectorFromPostableFieldKeysParams(telemetrytypes.PostableFieldKeysParams{
			Signal:       telemetrytypes.SignalLogs,
			Source:       telemetrytypes.SourceAudit,
			FieldContext: telemetrytypes.FieldContextAttribute,
			Limit:        1,
		})

		keys, complete, err := metadata.GetKeys(context.Background(), valuer.GenerateUUID(), selector)
		require.NoError(t, err)
		assert.False(t, complete)
		assert.Len(t, keys, 1)
		assert.Contains(t, keys, "a.key")
		assert.NoError(t, mock.ExpectationsWereMet())
	})

	t.Run("EmptyTableStillReturnsIntrinsics", func(t *testing.T) {
		mockTelemetryStore := telemetrystoretest.New(telemetrystore.Config{}, &regexMatcher{})
		mock := mockTelemetryStore.Mock()
		metadata := NewTelemetryMetaStore(instrumentationtest.New().ToProviderSettings(), mockTelemetryStore, flaggertest.New(t))

		mock.ExpectQuery(`SELECT distinctJSONPathsAndTypes\(attributes\), distinctJSONPathsAndTypes\(scope\.attributes\) FROM signoz_audit\.distributed_logs$`).
			WillReturnRows(cmock.NewRows(
				[]cmock.ColumnType{
					{Name: "attr_paths", Type: "Map(String, Array(String))"},
					{Name: "scope_paths", Type: "Map(String, Array(String))"},
				},
				[][]any{{map[string][]string{}, map[string][]string{}}},
			))
		mock.ExpectQuery(`SELECT DISTINCT arrayJoin\(JSONExtractKeys\(labels\)\) AS tag_key FROM signoz_audit\.distributed_logs_resource LIMIT \?`).
			WithArgs(1001).
			WillReturnRows(cmock.NewRows([]cmock.ColumnType{{Name: "tag_key", Type: "String"}}, [][]any{}))

		selector := telemetrytypes.NewFieldKeySelectorFromPostableFieldKeysParams(telemetrytypes.PostableFieldKeysParams{
			Signal: telemetrytypes.SignalLogs,
			Source: telemetrytypes.SourceAudit,
		})

		keys, complete, err := metadata.GetKeys(context.Background(), valuer.GenerateUUID(), selector)
		require.NoError(t, err)
		assert.True(t, complete)
		assert.Contains(t, keys, "body")
		assert.Contains(t, keys, "event_name")
		assert.Contains(t, keys, "scope.name")
		assert.NoError(t, mock.ExpectationsWereMet())
	})

	t.Run("GetKeysMultiExactMatch", func(t *testing.T) {
		mockTelemetryStore := telemetrystoretest.New(telemetrystore.Config{}, &regexMatcher{})
		mock := mockTelemetryStore.Mock()
		metadata := NewTelemetryMetaStore(instrumentationtest.New().ToProviderSettings(), mockTelemetryStore, flaggertest.New(t))

		mock.ExpectQuery(`SELECT distinctJSONPathsAndTypes\(attributes\), distinctJSONPathsAndTypes\(scope\.attributes\) FROM signoz_audit\.distributed_logs$`).
			WillReturnRows(cmock.NewRows(
				[]cmock.ColumnType{
					{Name: "attr_paths", Type: "Map(String, Array(String))"},
					{Name: "scope_paths", Type: "Map(String, Array(String))"},
				},
				[][]any{{
					map[string][]string{"signoz.audit.verb": {"String"}, "signoz.audit.outcome": {"String"}},
					map[string][]string{},
				}},
			))
		mock.ExpectQuery(`SELECT DISTINCT arrayJoin\(JSONExtractKeys\(labels\)\) AS tag_key FROM signoz_audit\.distributed_logs_resource WHERE \(tag_key = \? OR tag_key = \?\) LIMIT \?`).
			WithArgs("signoz.resource.kind", "signoz.audit.verb", 1001).
			WillReturnRows(cmock.NewRows(
				[]cmock.ColumnType{{Name: "tag_key", Type: "String"}},
				[][]any{{"signoz.resource.kind"}},
			))

		keys, complete, err := metadata.GetKeysMulti(context.Background(), valuer.GenerateUUID(), []*telemetrytypes.FieldKeySelector{
			{Name: "signoz.resource.kind", Signal: telemetrytypes.SignalLogs, Source: telemetrytypes.SourceAudit, SelectorMatchType: telemetrytypes.FieldSelectorMatchTypeExact},
			{Name: "signoz.audit.verb", Signal: telemetrytypes.SignalLogs, Source: telemetrytypes.SourceAudit, SelectorMatchType: telemetrytypes.FieldSelectorMatchTypeExact},
		})
		require.NoError(t, err)
		assert.True(t, complete)
		assert.Len(t, keys, 2)
		assert.Equal(t, telemetrytypes.FieldContextResource, keys["signoz.resource.kind"][0].FieldContext)
		assert.Equal(t, telemetrytypes.FieldContextAttribute, keys["signoz.audit.verb"][0].FieldContext)
		assert.NoError(t, mock.ExpectationsWereMet())
	})
}

func TestGetAuditFieldValues(t *testing.T) {
	t.Run("LogIntrinsicBodyAndNumericPreservesZero", func(t *testing.T) {
		mockTelemetryStore := telemetrystoretest.New(telemetrystore.Config{}, &regexMatcher{})
		mock := mockTelemetryStore.Mock()
		metadata := NewTelemetryMetaStore(instrumentationtest.New().ToProviderSettings(), mockTelemetryStore, flaggertest.New(t))

		mock.ExpectQuery(`SELECT DISTINCT body\.message FROM signoz_audit\.distributed_logs WHERE body\.message <> \? AND LOWER\(body\.message\) LIKE LOWER\(\?\) LIMIT \?`).
			WithArgs("", "%dash%", 51).
			WillReturnRows(cmock.NewRows(
				[]cmock.ColumnType{{Name: "body.message", Type: "String"}},
				[][]any{{"alice created dashboard"}},
			))

		bodySel := telemetrytypes.NewFieldValueSelectorFromPostableFieldValueParams(telemetrytypes.PostableFieldValueParams{
			Name: "body",
			PostableFieldKeysParams: telemetrytypes.PostableFieldKeysParams{
				Signal:     telemetrytypes.SignalLogs,
				Source:     telemetrytypes.SourceAudit,
				SearchText: "dash",
			},
		})
		bodyVals, complete, err := metadata.GetAllValues(context.Background(), valuer.GenerateUUID(), bodySel)
		require.NoError(t, err)
		assert.True(t, complete)
		assert.Equal(t, []string{"alice created dashboard"}, bodyVals.StringValues)

		mock.ExpectQuery(`SELECT DISTINCT toFloat64\(trace_flags\) FROM signoz_audit\.distributed_logs LIMIT \?`).
			WithArgs(51).
			WillReturnRows(cmock.NewRows(
				[]cmock.ColumnType{{Name: "trace_flags", Type: "Float64"}},
				[][]any{{float64(0)}, {float64(1)}},
			))

		flagsSel := telemetrytypes.NewFieldValueSelectorFromPostableFieldValueParams(telemetrytypes.PostableFieldValueParams{
			Name: "trace_flags",
			PostableFieldKeysParams: telemetrytypes.PostableFieldKeysParams{
				Signal: telemetrytypes.SignalLogs,
				Source: telemetrytypes.SourceAudit,
			},
		})
		flagsVals, complete, err := metadata.GetAllValues(context.Background(), valuer.GenerateUUID(), flagsSel)
		require.NoError(t, err)
		assert.True(t, complete)
		assert.Equal(t, []float64{0, 1}, flagsVals.NumberValues)
		assert.NoError(t, mock.ExpectationsWereMet())
	})

	t.Run("ScopeNameViaPrefix", func(t *testing.T) {
		mockTelemetryStore := telemetrystoretest.New(telemetrystore.Config{}, &regexMatcher{})
		mock := mockTelemetryStore.Mock()
		metadata := NewTelemetryMetaStore(instrumentationtest.New().ToProviderSettings(), mockTelemetryStore, flaggertest.New(t))

		// NameMatchSelectors produces ("scope.name", unspecified) then ("name", scope); both query scope.name.
		for range 2 {
			mock.ExpectQuery(`SELECT DISTINCT scope\.name FROM signoz_audit\.distributed_logs WHERE scope\.name <> '' LIMIT \?`).
				WithArgs(51).
				WillReturnRows(cmock.NewRows(
					[]cmock.ColumnType{{Name: "scope.name", Type: "String"}},
					[][]any{{"signoz.audit"}},
				))
		}

		sel := telemetrytypes.NewFieldValueSelectorFromPostableFieldValueParams(telemetrytypes.PostableFieldValueParams{
			Name: "scope.name",
			PostableFieldKeysParams: telemetrytypes.PostableFieldKeysParams{
				Signal: telemetrytypes.SignalLogs,
				Source: telemetrytypes.SourceAudit,
			},
		})
		vals, complete, err := metadata.GetAllValues(context.Background(), valuer.GenerateUUID(), sel)
		require.NoError(t, err)
		assert.True(t, complete)
		assert.Equal(t, []string{"signoz.audit"}, vals.StringValues)
		assert.NoError(t, mock.ExpectationsWereMet())
	})

	t.Run("ResourceWithTimeBoundsAndSearchText", func(t *testing.T) {
		mockTelemetryStore := telemetrystoretest.New(telemetrystore.Config{}, &regexMatcher{})
		mock := mockTelemetryStore.Mock()
		metadata := NewTelemetryMetaStore(instrumentationtest.New().ToProviderSettings(), mockTelemetryStore, flaggertest.New(t))

		// StartUnixMilli is rounded down to a 6-hour boundary: 1728000000000 -> 1728000000000 (exact 6h multiple).
		startMs := int64(1728000000000)
		endMs := int64(1728003600000)
		mock.ExpectQuery(`SELECT DISTINCT JSONExtractString\(labels, \?\) AS val FROM signoz_audit\.distributed_logs_resource WHERE JSONExtractString\(labels, \?\) <> '' AND LOWER\(JSONExtractString\(labels, \?\)\) LIKE LOWER\(\?\) AND seen_at_ts_bucket_start >= \? AND seen_at_ts_bucket_start <= \? LIMIT \?`).
			WithArgs("signoz.resource.kind", "signoz.resource.kind", "signoz.resource.kind", "%dash%", uint64(1727998200), uint64(1728003600), 51).
			WillReturnRows(cmock.NewRows(
				[]cmock.ColumnType{{Name: "val", Type: "String"}},
				[][]any{{"dashboard"}},
			))

		sel := telemetrytypes.NewFieldValueSelectorFromPostableFieldValueParams(telemetrytypes.PostableFieldValueParams{
			Name: "signoz.resource.kind",
			PostableFieldKeysParams: telemetrytypes.PostableFieldKeysParams{
				Signal:         telemetrytypes.SignalLogs,
				Source:         telemetrytypes.SourceAudit,
				FieldContext:   telemetrytypes.FieldContextResource,
				SearchText:     "dash",
				StartUnixMilli: startMs,
				EndUnixMilli:   endMs,
			},
		})
		vals, complete, err := metadata.GetAllValues(context.Background(), valuer.GenerateUUID(), sel)
		require.NoError(t, err)
		assert.True(t, complete)
		assert.Equal(t, []string{"dashboard"}, vals.StringValues)
		assert.NoError(t, mock.ExpectationsWereMet())
	})

	t.Run("AttributeUnspecifiedDynamicTypeRoutesAndDedupes", func(t *testing.T) {
		mockTelemetryStore := telemetrystoretest.New(telemetrystore.Config{}, &regexMatcher{})
		mock := mockTelemetryStore.Mock()
		metadata := NewTelemetryMetaStore(instrumentationtest.New().ToProviderSettings(), mockTelemetryStore, flaggertest.New(t))

		mock.ExpectQuery(`SELECT DISTINCT dynamicType\(attributes\.` + "`mixed.field`" + `\), attributes\.` + "`mixed.field`" + `::String FROM signoz_audit\.distributed_logs WHERE attributes\.` + "`mixed.field`" + ` IS NOT NULL AND attributes\.` + "`mixed.field`" + `::String <> '' LIMIT \?`).
			WithArgs(51).
			WillReturnRows(cmock.NewRows(
				[]cmock.ColumnType{{Name: "dt", Type: "String"}, {Name: "val", Type: "String"}},
				[][]any{
					{"Int64", "200"},
					{"Float64", "200"},
					{"String", "ok"},
					{"Bool", "true"},
				},
			))

		sel := telemetrytypes.NewFieldValueSelectorFromPostableFieldValueParams(telemetrytypes.PostableFieldValueParams{
			Name: "mixed.field",
			PostableFieldKeysParams: telemetrytypes.PostableFieldKeysParams{
				Signal:       telemetrytypes.SignalLogs,
				Source:       telemetrytypes.SourceAudit,
				FieldContext: telemetrytypes.FieldContextAttribute,
			},
		})
		vals, complete, err := metadata.GetAllValues(context.Background(), valuer.GenerateUUID(), sel)
		require.NoError(t, err)
		assert.True(t, complete)
		assert.Equal(t, []float64{200}, vals.NumberValues)
		assert.Equal(t, []string{"ok"}, vals.StringValues)
		assert.Equal(t, []bool{true}, vals.BoolValues)
		assert.NoError(t, mock.ExpectationsWereMet())
	})

	t.Run("AttributeExplicitNumberAndBool", func(t *testing.T) {
		mockTelemetryStore := telemetrystoretest.New(telemetrystore.Config{}, &regexMatcher{})
		mock := mockTelemetryStore.Mock()
		metadata := NewTelemetryMetaStore(instrumentationtest.New().ToProviderSettings(), mockTelemetryStore, flaggertest.New(t))

		mock.ExpectQuery(`SELECT DISTINCT assumeNotNull\(toFloat64OrNull\(attributes\.` + "`http.response.status_code`" + `::String\)\) FROM signoz_audit\.distributed_logs WHERE toFloat64OrNull\(attributes\.` + "`http.response.status_code`" + `::String\) IS NOT NULL LIMIT \?`).
			WithArgs(2).
			WillReturnRows(cmock.NewRows(
				[]cmock.ColumnType{{Name: "val", Type: "Float64"}},
				[][]any{{float64(200)}, {float64(403)}},
			))

		numSel := telemetrytypes.NewFieldValueSelectorFromPostableFieldValueParams(telemetrytypes.PostableFieldValueParams{
			Name: "http.response.status_code",
			PostableFieldKeysParams: telemetrytypes.PostableFieldKeysParams{
				Signal:        telemetrytypes.SignalLogs,
				Source:        telemetrytypes.SourceAudit,
				FieldContext:  telemetrytypes.FieldContextAttribute,
				FieldDataType: telemetrytypes.FieldDataTypeNumber,
				Limit:         1,
			},
		})
		numVals, complete, err := metadata.GetAllValues(context.Background(), valuer.GenerateUUID(), numSel)
		require.NoError(t, err)
		assert.False(t, complete)
		assert.Equal(t, []float64{200}, numVals.NumberValues)

		mock.ExpectQuery(`SELECT DISTINCT attributes\.` + "`dry_run`" + `::String FROM signoz_audit\.distributed_logs WHERE dynamicType\(attributes\.` + "`dry_run`" + `\) = 'Bool' LIMIT \?`).
			WithArgs(51).
			WillReturnRows(cmock.NewRows(
				[]cmock.ColumnType{{Name: "val", Type: "String"}},
				[][]any{{"true"}, {"false"}},
			))

		boolSel := telemetrytypes.NewFieldValueSelectorFromPostableFieldValueParams(telemetrytypes.PostableFieldValueParams{
			Name: "dry_run",
			PostableFieldKeysParams: telemetrytypes.PostableFieldKeysParams{
				Signal:        telemetrytypes.SignalLogs,
				Source:        telemetrytypes.SourceAudit,
				FieldContext:  telemetrytypes.FieldContextAttribute,
				FieldDataType: telemetrytypes.FieldDataTypeBool,
			},
		})
		boolVals, complete, err := metadata.GetAllValues(context.Background(), valuer.GenerateUUID(), boolSel)
		require.NoError(t, err)
		assert.True(t, complete)
		assert.Equal(t, []bool{true, false}, boolVals.BoolValues)
		assert.NoError(t, mock.ExpectationsWereMet())
	})

	t.Run("BareKeyQueriesResourceAndAttributesAndMerges", func(t *testing.T) {
		mockTelemetryStore := telemetrystoretest.New(telemetrystore.Config{}, &regexMatcher{})
		mock := mockTelemetryStore.Mock()
		metadata := NewTelemetryMetaStore(instrumentationtest.New().ToProviderSettings(), mockTelemetryStore, flaggertest.New(t))

		mock.ExpectQuery(`SELECT DISTINCT JSONExtractString\(labels, \?\) AS val FROM signoz_audit\.distributed_logs_resource WHERE JSONExtractString\(labels, \?\) <> '' LIMIT \?`).
			WithArgs("signoz.resource.kind", "signoz.resource.kind", 51).
			WillReturnRows(cmock.NewRows(
				[]cmock.ColumnType{{Name: "val", Type: "String"}},
				[][]any{{"dashboard"}},
			))
		mock.ExpectQuery(`SELECT DISTINCT dynamicType\(attributes\.` + "`signoz.resource.kind`" + `\), attributes\.` + "`signoz.resource.kind`" + `::String FROM signoz_audit\.distributed_logs WHERE attributes\.` + "`signoz.resource.kind`" + ` IS NOT NULL AND attributes\.` + "`signoz.resource.kind`" + `::String <> '' LIMIT \?`).
			WithArgs(51).
			WillReturnRows(cmock.NewRows(
				[]cmock.ColumnType{{Name: "dt", Type: "String"}, {Name: "val", Type: "String"}},
				[][]any{},
			))

		sel := telemetrytypes.NewFieldValueSelectorFromPostableFieldValueParams(telemetrytypes.PostableFieldValueParams{
			Name: "signoz.resource.kind",
			PostableFieldKeysParams: telemetrytypes.PostableFieldKeysParams{
				Signal: telemetrytypes.SignalLogs,
				Source: telemetrytypes.SourceAudit,
			},
		})
		vals, complete, err := metadata.GetAllValues(context.Background(), valuer.GenerateUUID(), sel)
		require.NoError(t, err)
		assert.True(t, complete)
		assert.Equal(t, []string{"dashboard"}, vals.StringValues)
		assert.NoError(t, mock.ExpectationsWereMet())
	})

	t.Run("AttributeAndScopeSearchPreservesDoubleDollarKey", func(t *testing.T) {
		mockTelemetryStore := telemetrystoretest.New(telemetrystore.Config{}, &regexMatcher{})
		mock := mockTelemetryStore.Mock()
		metadata := NewTelemetryMetaStore(instrumentationtest.New().ToProviderSettings(), mockTelemetryStore, flaggertest.New(t))

		mock.ExpectQuery(`SELECT DISTINCT attributes\.` + "`foo\\$\\$bar`" + `::String FROM signoz_audit\.distributed_logs WHERE attributes\.` + "`foo\\$\\$bar`" + ` IS NOT NULL AND attributes\.` + "`foo\\$\\$bar`" + `::String <> '' AND LOWER\(attributes\.` + "`foo\\$\\$bar`" + `::String\) LIKE LOWER\(\?\) LIMIT \?`).
			WithArgs("%val%", 51).
			WillReturnRows(cmock.NewRows(
				[]cmock.ColumnType{{Name: "val", Type: "String"}},
				[][]any{{"val1"}},
			))

		attrSel := telemetrytypes.NewFieldValueSelectorFromPostableFieldValueParams(telemetrytypes.PostableFieldValueParams{
			Name: "foo$$bar",
			PostableFieldKeysParams: telemetrytypes.PostableFieldKeysParams{
				Signal:        telemetrytypes.SignalLogs,
				Source:        telemetrytypes.SourceAudit,
				FieldContext:  telemetrytypes.FieldContextAttribute,
				FieldDataType: telemetrytypes.FieldDataTypeString,
				SearchText:    "val",
			},
		})
		attrVals, complete, err := metadata.GetAllValues(context.Background(), valuer.GenerateUUID(), attrSel)
		require.NoError(t, err)
		assert.True(t, complete)
		assert.Equal(t, []string{"val1"}, attrVals.StringValues)

		mock.ExpectQuery(`SELECT DISTINCT scope\.attributes\.` + "`foo\\$\\$bar`" + `::String FROM signoz_audit\.distributed_logs WHERE scope\.attributes\.` + "`foo\\$\\$bar`" + ` IS NOT NULL AND scope\.attributes\.` + "`foo\\$\\$bar`" + `::String <> '' AND LOWER\(scope\.attributes\.` + "`foo\\$\\$bar`" + `::String\) LIKE LOWER\(\?\) LIMIT \?`).
			WithArgs("%val%", 51).
			WillReturnRows(cmock.NewRows(
				[]cmock.ColumnType{{Name: "val", Type: "String"}},
				[][]any{{"val2"}},
			))

		scopeSel := telemetrytypes.NewFieldValueSelectorFromPostableFieldValueParams(telemetrytypes.PostableFieldValueParams{
			Name: "foo$$bar",
			PostableFieldKeysParams: telemetrytypes.PostableFieldKeysParams{
				Signal:       telemetrytypes.SignalLogs,
				Source:       telemetrytypes.SourceAudit,
				FieldContext: telemetrytypes.FieldContextScope,
				SearchText:   "val",
			},
		})
		scopeVals, complete, err := metadata.GetAllValues(context.Background(), valuer.GenerateUUID(), scopeSel)
		require.NoError(t, err)
		assert.True(t, complete)
		assert.Equal(t, []string{"val2"}, scopeVals.StringValues)
		assert.NoError(t, mock.ExpectationsWereMet())
	})
}

func TestGetRelatedValues_AuditShortCircuitsWithoutQuery(t *testing.T) {
	mockTelemetryStore := telemetrystoretest.New(telemetrystore.Config{}, &regexMatcher{})
	mock := mockTelemetryStore.Mock()
	metadata := NewTelemetryMetaStore(instrumentationtest.New().ToProviderSettings(), mockTelemetryStore, flaggertest.New(t))

	sel := telemetrytypes.NewFieldValueSelectorFromPostableFieldValueParams(telemetrytypes.PostableFieldValueParams{
		Name:          "signoz.principal.email",
		ExistingQuery: "signoz.audit.outcome = 'failure'",
		PostableFieldKeysParams: telemetrytypes.PostableFieldKeysParams{
			Signal: telemetrytypes.SignalLogs,
			Source: telemetrytypes.SourceAudit,
		},
	})

	values, complete, err := metadata.GetRelatedValues(context.Background(), valuer.GenerateUUID(), sel)
	require.NoError(t, err)
	assert.True(t, complete)
	assert.Empty(t, values)
	assert.NoError(t, mock.ExpectationsWereMet())
}
