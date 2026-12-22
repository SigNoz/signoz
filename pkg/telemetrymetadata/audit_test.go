package telemetrymetadata

import (
	"context"
	"testing"
	"time"

	cmock "github.com/SigNoz/clickhouse-go-mock"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/SigNoz/signoz/pkg/flagger/flaggertest"
	"github.com/SigNoz/signoz/pkg/instrumentation/instrumentationtest"
	"github.com/SigNoz/signoz/pkg/querybuilder"
	"github.com/SigNoz/signoz/pkg/telemetrystore"
	"github.com/SigNoz/signoz/pkg/telemetrystore/telemetrystoretest"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

func newAuditTestMetaStore(t *testing.T) (*telemetryMetaStore, cmock.ClickConnMockCommon, uint64, uint64) {
	t.Helper()

	mockTelemetryStore := telemetrystoretest.New(telemetrystore.Config{}, &regexMatcher{})
	store := NewTelemetryMetaStore(instrumentationtest.New().ToProviderSettings(), mockTelemetryStore, flaggertest.New(t), 0).(*telemetryMetaStore)
	fixedNow := time.Unix(1730000000, 0).UTC()
	store.now = func() time.Time { return fixedNow }

	cutoff := fixedNow.Add(-auditLookbackWindow)
	startNs := uint64(cutoff.UnixNano())
	startBucket := uint64(cutoff.Unix()) - querybuilder.BucketAdjustment
	return store, mockTelemetryStore.Mock(), startNs, startBucket
}

func TestGetAuditKeys_UnspecifiedContextDiscoversAllAndMergesIntrinsics(t *testing.T) {
	metadata, mock, startNs, startBucket := newAuditTestMetaStore(t)

	mock.ExpectQuery(`SELECT distinctJSONPathsAndTypes\(attributes\), distinctJSONPathsAndTypes\(scope\.attributes\) FROM signoz_audit\.distributed_logs WHERE timestamp >= \? AND ts_bucket_start >= \?$`).
		WithArgs(startNs, startBucket).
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
					"signoz.audit.tags":         {"Array(Nullable(String))"},
					"signoz.audit.payload":      {"JSON(max_dynamic_types=16, max_dynamic_paths=0)"},
				},
				map[string][]string{
					"scope.custom": {"String"},
					"scope.tags":   {"Array(Dynamic)"},
				},
			}},
		))

	mock.ExpectQuery(`SELECT DISTINCT arrayJoin\(JSONExtractKeys\(labels\)\) AS tag_key FROM signoz_audit\.distributed_logs_resource WHERE seen_at_ts_bucket_start >= \? LIMIT \?`).
		WithArgs(startBucket, 1001).
		WillReturnRows(cmock.NewRows(
			[]cmock.ColumnType{{Name: "tag_key", Type: "String"}},
			[][]any{{"signoz.resource.kind"}, {"service.name"}},
		))

	selector := telemetrytypes.NewFieldKeySelectorFromPostableFieldKeysParams(telemetrytypes.PostableFieldKeysParams{
		Signal:         telemetrytypes.SignalLogs,
		Source:         telemetrytypes.SourceAudit,
		StartUnixMilli: 1700000000000,
		EndUnixMilli:   1700003600000,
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

	require.Len(t, keys["event_name"], 1)
	assert.Equal(t, telemetrytypes.FieldContextLog, keys["event_name"][0].FieldContext)

	require.Len(t, keys["scope.name"], 1)
	assert.Equal(t, telemetrytypes.FieldContextScope, keys["scope.name"][0].FieldContext)

	assert.NotContains(t, keys, "signoz.audit.tags")
	assert.NotContains(t, keys, "signoz.audit.payload")
	assert.NotContains(t, keys, "scope.tags")

	assert.NoError(t, mock.ExpectationsWereMet())
}

func TestGetAuditKeys_ContextAndDataTypeFiltering(t *testing.T) {
	t.Run("LogContextSkipsClickHouse", func(t *testing.T) {
		metadata, mock, _, _ := newAuditTestMetaStore(t)

		selector := telemetrytypes.NewFieldKeySelectorFromPostableFieldKeysParams(telemetrytypes.PostableFieldKeysParams{
			Signal:       telemetrytypes.SignalLogs,
			Source:       telemetrytypes.SourceAudit,
			FieldContext: telemetrytypes.FieldContextLog,
		})

		keys, complete, err := metadata.GetKeys(context.Background(), valuer.GenerateUUID(), selector)
		require.NoError(t, err)
		assert.True(t, complete)
		assert.Contains(t, keys, "body")
		assert.Contains(t, keys, "event_name")
		assert.Contains(t, keys, "severity_number")
		assert.NotContains(t, keys, "scope.name")
		assert.NoError(t, mock.ExpectationsWereMet())
	})

	t.Run("NumberDataTypeSkipsResourceTable", func(t *testing.T) {
		metadata, mock, startNs, startBucket := newAuditTestMetaStore(t)

		mock.ExpectQuery(`SELECT distinctJSONPathsAndTypes\(attributes\), distinctJSONPathsAndTypes\(scope\.attributes\) FROM signoz_audit\.distributed_logs WHERE timestamp >= \? AND ts_bucket_start >= \?$`).
			WithArgs(startNs, startBucket).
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
		assert.Contains(t, keys, "trace_flags")
		assert.NotContains(t, keys, "signoz.audit.verb")
		assert.NoError(t, mock.ExpectationsWereMet())
	})

	t.Run("LimitTruncationMarksIncompleteAndKeepsIntrinsics", func(t *testing.T) {
		metadata, mock, startNs, startBucket := newAuditTestMetaStore(t)

		mock.ExpectQuery(`SELECT distinctJSONPathsAndTypes\(attributes\) FROM signoz_audit\.distributed_logs WHERE timestamp >= \? AND ts_bucket_start >= \?$`).
			WithArgs(startNs, startBucket).
			WillReturnRows(cmock.NewRows(
				[]cmock.ColumnType{{Name: "attr_paths", Type: "Map(String, Array(String))"}},
				[][]any{{
					map[string][]string{
						"attr.a": {"String"},
						"attr.b": {"String"},
						"attr.c": {"String"},
					},
				}},
			))

		selector := telemetrytypes.NewFieldKeySelectorFromPostableFieldKeysParams(telemetrytypes.PostableFieldKeysParams{
			Signal:       telemetrytypes.SignalLogs,
			Source:       telemetrytypes.SourceAudit,
			FieldContext: telemetrytypes.FieldContextAttribute,
			Limit:        2,
		})

		keys, complete, err := metadata.GetKeys(context.Background(), valuer.GenerateUUID(), selector)
		require.NoError(t, err)
		assert.False(t, complete)
		assert.Len(t, keys, 2)
		assert.Contains(t, keys, "attr.a")
		assert.Contains(t, keys, "attr.b")
		assert.NoError(t, mock.ExpectationsWereMet())
	})

	t.Run("EmptyTableStillReturnsIntrinsics", func(t *testing.T) {
		metadata, mock, startNs, startBucket := newAuditTestMetaStore(t)

		mock.ExpectQuery(`SELECT distinctJSONPathsAndTypes\(attributes\), distinctJSONPathsAndTypes\(scope\.attributes\) FROM signoz_audit\.distributed_logs WHERE timestamp >= \? AND ts_bucket_start >= \?$`).
			WithArgs(startNs, startBucket).
			WillReturnRows(cmock.NewRows(
				[]cmock.ColumnType{
					{Name: "attr_paths", Type: "Map(String, Array(String))"},
					{Name: "scope_paths", Type: "Map(String, Array(String))"},
				},
				[][]any{},
			))
		mock.ExpectQuery(`SELECT DISTINCT arrayJoin\(JSONExtractKeys\(labels\)\) AS tag_key FROM signoz_audit\.distributed_logs_resource WHERE seen_at_ts_bucket_start >= \? LIMIT \?`).
			WithArgs(startBucket, 1001).
			WillReturnRows(cmock.NewRows([]cmock.ColumnType{{Name: "tag_key", Type: "String"}}, [][]any{}))

		selector := telemetrytypes.NewFieldKeySelectorFromPostableFieldKeysParams(telemetrytypes.PostableFieldKeysParams{
			Signal: telemetrytypes.SignalLogs,
			Source: telemetrytypes.SourceAudit,
		})

		keys, complete, err := metadata.GetKeys(context.Background(), valuer.GenerateUUID(), selector)
		require.NoError(t, err)
		assert.True(t, complete)
		assert.Contains(t, keys, "event_name")
		assert.Contains(t, keys, "body")
		assert.Contains(t, keys, "scope.name")
		assert.NoError(t, mock.ExpectationsWereMet())
	})

	t.Run("GetKeysMultiExactMatch", func(t *testing.T) {
		metadata, mock, startNs, startBucket := newAuditTestMetaStore(t)

		mock.ExpectQuery(`SELECT distinctJSONPathsAndTypes\(attributes\), distinctJSONPathsAndTypes\(scope\.attributes\) FROM signoz_audit\.distributed_logs WHERE timestamp >= \? AND ts_bucket_start >= \?$`).
			WithArgs(startNs, startBucket).
			WillReturnRows(cmock.NewRows(
				[]cmock.ColumnType{
					{Name: "attr_paths", Type: "Map(String, Array(String))"},
					{Name: "scope_paths", Type: "Map(String, Array(String))"},
				},
				[][]any{{
					map[string][]string{"signoz.audit.verb": {"String"}, "other": {"String"}},
					map[string][]string{},
				}},
			))
		mock.ExpectQuery(`SELECT DISTINCT arrayJoin\(JSONExtractKeys\(labels\)\) AS tag_key FROM signoz_audit\.distributed_logs_resource WHERE \(tag_key = \? OR tag_key = \?\) AND seen_at_ts_bucket_start >= \? LIMIT \?`).
			WithArgs("signoz.resource.kind", "signoz.audit.verb", startBucket, 1001).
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
		assert.Contains(t, keys, "signoz.resource.kind")
		assert.Contains(t, keys, "signoz.audit.verb")
		assert.NotContains(t, keys, "other")
		assert.NoError(t, mock.ExpectationsWereMet())
	})
}

func TestGetAuditFieldValues(t *testing.T) {
	t.Run("LogIntrinsicBodyAndNumericPreservesZero", func(t *testing.T) {
		metadata, mock, startNs, startBucket := newAuditTestMetaStore(t)

		mock.ExpectQuery(`SELECT DISTINCT body\.message FROM signoz_audit\.distributed_logs WHERE body\.message <> \? AND LOWER\(body\.message\) LIKE LOWER\(\?\) AND timestamp >= \? AND ts_bucket_start >= \? LIMIT \?`).
			WithArgs("", "%created%", startNs, startBucket, 51).
			WillReturnRows(cmock.NewRows(
				[]cmock.ColumnType{{Name: "body.message", Type: "String"}},
				[][]any{{"alice created dashboard"}},
			))

		bodySel := telemetrytypes.NewFieldValueSelectorFromPostableFieldValueParams(telemetrytypes.PostableFieldValueParams{
			Name: "body",
			PostableFieldKeysParams: telemetrytypes.PostableFieldKeysParams{
				Signal:     telemetrytypes.SignalLogs,
				Source:     telemetrytypes.SourceAudit,
				SearchText: "created",
			},
		})
		bodyVals, complete, err := metadata.GetAllValues(context.Background(), valuer.GenerateUUID(), bodySel)
		require.NoError(t, err)
		assert.True(t, complete)
		assert.Equal(t, []string{"alice created dashboard"}, bodyVals.StringValues)

		mock.ExpectQuery(`SELECT DISTINCT toFloat64\(severity_number\) FROM signoz_audit\.distributed_logs WHERE timestamp >= \? AND ts_bucket_start >= \? LIMIT \?`).
			WithArgs(startNs, startBucket, 51).
			WillReturnRows(cmock.NewRows(
				[]cmock.ColumnType{{Name: "severity_number", Type: "Float64"}},
				[][]any{{float64(0)}, {float64(9)}},
			))

		sevSel := telemetrytypes.NewFieldValueSelectorFromPostableFieldValueParams(telemetrytypes.PostableFieldValueParams{
			Name: "severity_number",
			PostableFieldKeysParams: telemetrytypes.PostableFieldKeysParams{
				Signal: telemetrytypes.SignalLogs,
				Source: telemetrytypes.SourceAudit,
			},
		})
		sevVals, complete, err := metadata.GetAllValues(context.Background(), valuer.GenerateUUID(), sevSel)
		require.NoError(t, err)
		assert.True(t, complete)
		assert.Equal(t, []float64{0, 9}, sevVals.NumberValues)
		assert.NoError(t, mock.ExpectationsWereMet())
	})

	t.Run("ScopeNameViaPrefix", func(t *testing.T) {
		metadata, mock, startNs, startBucket := newAuditTestMetaStore(t)

		// NameMatchSelectors tries both the literal key ("scope.name") and stripped ("name" with FieldContextScope).
		for range 2 {
			mock.ExpectQuery(`SELECT DISTINCT scope\.name FROM signoz_audit\.distributed_logs WHERE scope\.name <> '' AND timestamp >= \? AND ts_bucket_start >= \? LIMIT \?`).
				WithArgs(startNs, startBucket, 51).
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

	t.Run("ResourceIgnoresCallerTimeBoundsAndAppliesLookback", func(t *testing.T) {
		metadata, mock, _, startBucket := newAuditTestMetaStore(t)

		mock.ExpectQuery(`SELECT DISTINCT JSONExtractString\(labels, \?\) AS val FROM signoz_audit\.distributed_logs_resource WHERE JSONExtractString\(labels, \?\) <> '' AND LOWER\(JSONExtractString\(labels, \?\)\) LIKE LOWER\(\?\) AND seen_at_ts_bucket_start >= \? LIMIT \?`).
			WithArgs("signoz.resource.kind", "signoz.resource.kind", "signoz.resource.kind", "%dash%", startBucket, 51).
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
				StartUnixMilli: 1700000000000,
				EndUnixMilli:   1700003600000,
			},
		})
		vals, complete, err := metadata.GetAllValues(context.Background(), valuer.GenerateUUID(), sel)
		require.NoError(t, err)
		assert.True(t, complete)
		assert.Equal(t, []string{"dashboard"}, vals.StringValues)
		assert.NoError(t, mock.ExpectationsWereMet())
	})

	t.Run("AttributeUnspecifiedDynamicTypeRoutesAndDedupes", func(t *testing.T) {
		metadata, mock, startNs, startBucket := newAuditTestMetaStore(t)

		mock.ExpectQuery(`SELECT DISTINCT dynamicType\(attributes\.`+"`mixed.field`"+`\), attributes\.`+"`mixed.field`"+`::String FROM signoz_audit\.distributed_logs WHERE dynamicType\(attributes\.`+"`mixed.field`"+`\) IN \('String', 'Bool', 'Int8', 'Int16', 'Int32', 'Int64', 'UInt8', 'UInt16', 'UInt32', 'UInt64', 'Float32', 'Float64'\) AND attributes\.`+"`mixed.field`"+`::String <> '' AND timestamp >= \? AND ts_bucket_start >= \? LIMIT \?`).
			WithArgs(startNs, startBucket, 51).
			WillReturnRows(cmock.NewRows(
				[]cmock.ColumnType{{Name: "dt", Type: "String"}, {Name: "val", Type: "String"}},
				[][]any{
					{"Int64", "200"},
					{"Float64", "200"},
					{"String", "ok"},
					{"Bool", "true"},
					{"Array(Nullable(String))", `["a","b"]`},
					{"Array(Dynamic)", `[1,"x"]`},
					{"JSON(max_dynamic_types=16, max_dynamic_paths=0)", `{"k":"v"}`},
					{"Map(String, String)", `{'k':'v'}`},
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
		metadata, mock, startNs, startBucket := newAuditTestMetaStore(t)

		mock.ExpectQuery(`SELECT DISTINCT assumeNotNull\(toFloat64OrNull\(attributes\.`+"`http.response.status_code`"+`::String\)\) FROM signoz_audit\.distributed_logs WHERE toFloat64OrNull\(attributes\.`+"`http.response.status_code`"+`::String\) IS NOT NULL AND timestamp >= \? AND ts_bucket_start >= \? LIMIT \?`).
			WithArgs(startNs, startBucket, 2).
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

		mock.ExpectQuery(`SELECT DISTINCT attributes\.`+"`dry_run`"+`::String FROM signoz_audit\.distributed_logs WHERE dynamicType\(attributes\.`+"`dry_run`"+`\) = 'Bool' AND timestamp >= \? AND ts_bucket_start >= \? LIMIT \?`).
			WithArgs(startNs, startBucket, 51).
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
		metadata, mock, startNs, startBucket := newAuditTestMetaStore(t)

		mock.ExpectQuery(`SELECT DISTINCT JSONExtractString\(labels, \?\) AS val FROM signoz_audit\.distributed_logs_resource WHERE JSONExtractString\(labels, \?\) <> '' AND seen_at_ts_bucket_start >= \? LIMIT \?`).
			WithArgs("signoz.resource.kind", "signoz.resource.kind", startBucket, 51).
			WillReturnRows(cmock.NewRows(
				[]cmock.ColumnType{{Name: "val", Type: "String"}},
				[][]any{{"dashboard"}},
			))
		mock.ExpectQuery(`SELECT DISTINCT dynamicType\(attributes\.`+"`signoz.resource.kind`"+`\), attributes\.`+"`signoz.resource.kind`"+`::String FROM signoz_audit\.distributed_logs WHERE dynamicType\(attributes\.`+"`signoz.resource.kind`"+`\) IN \('String', 'Bool', 'Int8', 'Int16', 'Int32', 'Int64', 'UInt8', 'UInt16', 'UInt32', 'UInt64', 'Float32', 'Float64'\) AND attributes\.`+"`signoz.resource.kind`"+`::String <> '' AND timestamp >= \? AND ts_bucket_start >= \? LIMIT \?`).
			WithArgs(startNs, startBucket, 51).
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
		metadata, mock, startNs, startBucket := newAuditTestMetaStore(t)

		mock.ExpectQuery(`SELECT DISTINCT attributes\.`+"`foo\\$\\$bar`"+`::String FROM signoz_audit\.distributed_logs WHERE dynamicType\(attributes\.`+"`foo\\$\\$bar`"+`\) = 'String' AND attributes\.`+"`foo\\$\\$bar`"+`::String <> '' AND LOWER\(attributes\.`+"`foo\\$\\$bar`"+`::String\) LIKE LOWER\(\?\) AND timestamp >= \? AND ts_bucket_start >= \? LIMIT \?`).
			WithArgs("%val%", startNs, startBucket, 51).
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

		mock.ExpectQuery(`SELECT DISTINCT scope\.attributes\.`+"`foo\\$\\$bar`"+`::String FROM signoz_audit\.distributed_logs WHERE dynamicType\(scope\.attributes\.`+"`foo\\$\\$bar`"+`\) = 'String' AND scope\.attributes\.`+"`foo\\$\\$bar`"+`::String <> '' AND LOWER\(scope\.attributes\.`+"`foo\\$\\$bar`"+`::String\) LIKE LOWER\(\?\) AND timestamp >= \? AND ts_bucket_start >= \? LIMIT \?`).
			WithArgs("%val%", startNs, startBucket, 51).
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
	metadata, mock, _, _ := newAuditTestMetaStore(t)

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

func TestClickhouseJSONTypeToFieldDataType(t *testing.T) {
	testCases := []struct {
		name     string
		chType   string
		wantType telemetrytypes.FieldDataType
		wantOK   bool
	}{
		{name: "String_ReturnsString", chType: "String", wantType: telemetrytypes.FieldDataTypeString, wantOK: true},
		{name: "LowCardinalityNullableString_ReturnsString", chType: "LowCardinality(Nullable(String))", wantType: telemetrytypes.FieldDataTypeString, wantOK: true},
		{name: "NullableBool_ReturnsBool", chType: "Nullable(Bool)", wantType: telemetrytypes.FieldDataTypeBool, wantOK: true},
		{name: "Int64_ReturnsNumber", chType: "Int64", wantType: telemetrytypes.FieldDataTypeNumber, wantOK: true},
		{name: "Float64_ReturnsNumber", chType: "Float64", wantType: telemetrytypes.FieldDataTypeNumber, wantOK: true},
		{name: "ArrayString_Skipped", chType: "Array(Nullable(String))", wantType: telemetrytypes.FieldDataTypeUnspecified, wantOK: false},
		{name: "ArrayDynamic_Skipped", chType: "Array(Dynamic)", wantType: telemetrytypes.FieldDataTypeUnspecified, wantOK: false},
		{name: "ArrayJSON_Skipped", chType: "Array(JSON(max_dynamic_types=16, max_dynamic_paths=0))", wantType: telemetrytypes.FieldDataTypeUnspecified, wantOK: false},
		{name: "JSONObject_Skipped", chType: "JSON(max_dynamic_types=16, max_dynamic_paths=0)", wantType: telemetrytypes.FieldDataTypeUnspecified, wantOK: false},
		{name: "Map_Skipped", chType: "Map(String, String)", wantType: telemetrytypes.FieldDataTypeUnspecified, wantOK: false},
		{name: "None_Skipped", chType: "None", wantType: telemetrytypes.FieldDataTypeUnspecified, wantOK: false},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			gotType, gotOK := clickhouseJSONTypeToFieldDataType(testCase.chType)
			assert.Equal(t, testCase.wantType, gotType)
			assert.Equal(t, testCase.wantOK, gotOK)
		})
	}
}

func TestGetKeysMulti_AuditTimeBounds(t *testing.T) {
	olderStartMilli := int64(1720000000000)
	olderEndMilli := int64(1720086400000)
	olderStartNs := uint64(olderStartMilli) * uint64(time.Millisecond)
	olderStartBucket := uint64(olderStartMilli)/1000 - querybuilder.BucketAdjustment
	olderEndNs := uint64(olderEndMilli) * uint64(time.Millisecond)
	olderEndBucket := uint64(olderEndMilli) / 1000

	endOnlyCutoff := time.UnixMilli(olderEndMilli).Add(-auditLookbackWindow)
	endOnlyStartNs := uint64(endOnlyCutoff.UnixMilli()) * uint64(time.Millisecond)
	endOnlyStartBucket := uint64(endOnlyCutoff.UnixMilli())/1000 - querybuilder.BucketAdjustment

	testCases := []struct {
		name               string
		startUnixMilli     int64
		endUnixMilli       int64
		expectedLogQuery   string
		expectedLogArgs    []any
		expectedResQuery   string
		expectedResArgs    []any
		useDefaultLookback bool
	}{
		{
			name:             "OlderRange_UsesSelectorStartAndEnd",
			startUnixMilli:   olderStartMilli,
			endUnixMilli:     olderEndMilli,
			expectedLogQuery: `SELECT distinctJSONPathsAndTypes\(attributes\), distinctJSONPathsAndTypes\(scope\.attributes\) FROM signoz_audit\.distributed_logs WHERE timestamp >= \? AND ts_bucket_start >= \? AND timestamp <= \? AND ts_bucket_start <= \?$`,
			expectedLogArgs:  []any{olderStartNs, olderStartBucket, olderEndNs, olderEndBucket},
			expectedResQuery: `SELECT DISTINCT arrayJoin\(JSONExtractKeys\(labels\)\) AS tag_key FROM signoz_audit\.distributed_logs_resource WHERE \(tag_key = \?\) AND seen_at_ts_bucket_start >= \? AND seen_at_ts_bucket_start <= \? LIMIT \?`,
			expectedResArgs:  []any{"signoz.resource.kind", olderStartBucket, olderEndBucket, 1001},
		},
		{
			name:             "StartOnly_UsesSelectorLowerBound",
			startUnixMilli:   olderStartMilli,
			expectedLogQuery: `SELECT distinctJSONPathsAndTypes\(attributes\), distinctJSONPathsAndTypes\(scope\.attributes\) FROM signoz_audit\.distributed_logs WHERE timestamp >= \? AND ts_bucket_start >= \?$`,
			expectedLogArgs:  []any{olderStartNs, olderStartBucket},
			expectedResQuery: `SELECT DISTINCT arrayJoin\(JSONExtractKeys\(labels\)\) AS tag_key FROM signoz_audit\.distributed_logs_resource WHERE \(tag_key = \?\) AND seen_at_ts_bucket_start >= \? LIMIT \?`,
			expectedResArgs:  []any{"signoz.resource.kind", olderStartBucket, 1001},
		},
		{
			name:             "EndOnly_AnchorsLookbackAtEnd",
			endUnixMilli:     olderEndMilli,
			expectedLogQuery: `SELECT distinctJSONPathsAndTypes\(attributes\), distinctJSONPathsAndTypes\(scope\.attributes\) FROM signoz_audit\.distributed_logs WHERE timestamp >= \? AND ts_bucket_start >= \? AND timestamp <= \? AND ts_bucket_start <= \?$`,
			expectedLogArgs:  []any{endOnlyStartNs, endOnlyStartBucket, olderEndNs, olderEndBucket},
			expectedResQuery: `SELECT DISTINCT arrayJoin\(JSONExtractKeys\(labels\)\) AS tag_key FROM signoz_audit\.distributed_logs_resource WHERE \(tag_key = \?\) AND seen_at_ts_bucket_start >= \? AND seen_at_ts_bucket_start <= \? LIMIT \?`,
			expectedResArgs:  []any{"signoz.resource.kind", endOnlyStartBucket, olderEndBucket, 1001},
		},
		{
			name:               "UnsetBounds_FallsBackTo30DayLookback",
			expectedLogQuery:   `SELECT distinctJSONPathsAndTypes\(attributes\), distinctJSONPathsAndTypes\(scope\.attributes\) FROM signoz_audit\.distributed_logs WHERE timestamp >= \? AND ts_bucket_start >= \?$`,
			expectedResQuery:   `SELECT DISTINCT arrayJoin\(JSONExtractKeys\(labels\)\) AS tag_key FROM signoz_audit\.distributed_logs_resource WHERE \(tag_key = \?\) AND seen_at_ts_bucket_start >= \? LIMIT \?`,
			useDefaultLookback: true,
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			metadata, mock, defaultStartNs, defaultStartBucket := newAuditTestMetaStore(t)

			logArgs := testCase.expectedLogArgs
			resArgs := testCase.expectedResArgs
			if testCase.useDefaultLookback {
				logArgs = []any{defaultStartNs, defaultStartBucket}
				resArgs = []any{"signoz.resource.kind", defaultStartBucket, 1001}
			}

			mock.ExpectQuery(testCase.expectedLogQuery).
				WithArgs(logArgs...).
				WillReturnRows(cmock.NewRows(
					[]cmock.ColumnType{
						{Name: "attr_paths", Type: "Map(String, Array(String))"},
						{Name: "scope_paths", Type: "Map(String, Array(String))"},
					},
					[][]any{{map[string][]string{}, map[string][]string{}}},
				))

			mock.ExpectQuery(testCase.expectedResQuery).
				WithArgs(resArgs...).
				WillReturnRows(cmock.NewRows(
					[]cmock.ColumnType{{Name: "tag_key", Type: "String"}},
					[][]any{{"signoz.resource.kind"}},
				))

			keys, complete, err := metadata.GetKeysMulti(context.Background(), valuer.GenerateUUID(), []*telemetrytypes.FieldKeySelector{
				{
					Name:              "signoz.resource.kind",
					Signal:            telemetrytypes.SignalLogs,
					Source:            telemetrytypes.SourceAudit,
					SelectorMatchType: telemetrytypes.FieldSelectorMatchTypeExact,
					StartUnixMilli:    testCase.startUnixMilli,
					EndUnixMilli:      testCase.endUnixMilli,
				},
			})
			require.NoError(t, err)
			assert.True(t, complete)
			require.Len(t, keys["signoz.resource.kind"], 1)
			assert.Equal(t, telemetrytypes.FieldContextResource, keys["signoz.resource.kind"][0].FieldContext)
			assert.NoError(t, mock.ExpectationsWereMet())
		})
	}
}
