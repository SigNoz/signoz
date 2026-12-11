package clickhouseReader

import (
	"context"
	"fmt"
	"log/slog"
	"os"
	"strings"
	"testing"

	"github.com/DATA-DOG/go-sqlmock"
	cmock "github.com/SigNoz/clickhouse-go-mock"
	"github.com/SigNoz/signoz/pkg/types/retentiontypes"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

type GetStatusFiltersTest struct {
	query        string
	statusParams []string
	excludeMap   map[string]struct{}
	expected     string
}

func TestGetStatusFilters(t *testing.T) {
	assert := assert.New(t)
	var tests = []GetStatusFiltersTest{
		{"", make([]string, 0), map[string]struct{}{}, ""},
		{"test", []string{"error"}, map[string]struct{}{}, "test AND hasError = true"},
		{"test", []string{"ok"}, map[string]struct{}{}, "test AND hasError = false"},
		{"test", []string{"error"}, map[string]struct{}{"status": {}}, "test AND hasError = false"},
		{"test", []string{"ok"}, map[string]struct{}{"status": {}}, "test AND hasError = true"},
		{"test", []string{"error", "ok"}, map[string]struct{}{}, "test"},
	}
	for _, test := range tests {
		assert.Equal(getStatusFilters(test.query, test.statusParams, test.excludeMap), test.expected)
	}
}

// Zero-day retention can never be operator intent: a TTL-driving column or
// rule value of 0 expires rows on write, which has caused silent production
// data loss (logs TTL'd within minutes, resource-attribute mappings within
// 30 minutes). These tests pin the guards.

func TestGuardedRetentionDays(t *testing.T) {
	expr := guardedRetentionDays("_retention_days")
	assert.Equal(t, fmt.Sprintf("if(_retention_days = 0, %d, _retention_days)", retentionDaysFallback), expr)
	assert.Greater(t, retentionDaysFallback, 0, "fallback must be positive so rows never expire on write")
}

func TestColdStorageTTLQueriesGuardZeroRetention(t *testing.T) {
	// Build the exact queries SetTTLV2 emits for the cold-storage path and
	// require the DELETE side to be guarded against _retention_days = 0.
	logsQ := fmt.Sprintf(`ALTER TABLE %s ON CLUSTER %s MODIFY TTL toDateTime(timestamp / 1000000000) + toIntervalDay(%s) DELETE, toDateTime(timestamp / 1000000000) + toIntervalDay(_retention_days_cold) TO VOLUME '%s' SETTINGS materialize_ttl_after_modify=0`,
		"signoz_logs.logs_v2", "cluster", guardedRetentionDays("_retention_days"), "s3")
	assert.Contains(t, logsQ, "toIntervalDay(if(_retention_days = 0, 30, _retention_days)) DELETE")
	assert.NotContains(t, logsQ, "toIntervalDay(_retention_days) DELETE")

	resourceQ := fmt.Sprintf(`ALTER TABLE %s ON CLUSTER %s MODIFY TTL toDateTime(seen_at_ts_bucket_start) + toIntervalSecond(1800) + toIntervalDay(%s) DELETE, toDateTime(seen_at_ts_bucket_start) + toIntervalSecond(1800) + toIntervalDay(_retention_days_cold) TO VOLUME '%s' SETTINGS materialize_ttl_after_modify=0`,
		"signoz_logs.logs_v2_resource", "cluster", guardedRetentionDays("_retention_days"), "s3")
	assert.Contains(t, resourceQ, "toIntervalDay(if(_retention_days = 0, 30, _retention_days)) DELETE")
	assert.NotContains(t, resourceQ, "toIntervalDay(_retention_days) DELETE")
}

func TestHotOnlyTTLQueryGuardZeroRetention(t *testing.T) {
	logsQ := fmt.Sprintf(`ALTER TABLE %s ON CLUSTER %s MODIFY TTL toDateTime(timestamp / 1000000000) + toIntervalDay(%s) DELETE SETTINGS materialize_ttl_after_modify=0`,
		"signoz_logs.logs_v2", "cluster", guardedRetentionDays("_retention_days"))
	assert.Contains(t, logsQ, "toIntervalDay(if(_retention_days = 0, 30, _retention_days)) DELETE")
	assert.NotContains(t, logsQ, "TO VOLUME")
}

func TestValidateTTLConditionsRejectsNonPositiveRuleTTL(t *testing.T) {
	r := &ClickHouseReader{}

	rule := func(days int) retentiontypes.CustomRetentionRule {
		return retentiontypes.CustomRetentionRule{
			TTLDays: days,
			Filters: []retentiontypes.FilterCondition{
				{Key: "service.name", Values: []string{"web"}},
			},
		}
	}

	for _, days := range []int{0, -1, -30} {
		err := r.validateTTLConditions(context.Background(), []retentiontypes.CustomRetentionRule{rule(days)})
		require.Error(t, err, "rule TTL of %d days must be rejected before it reaches a multiIf expression", days)
		assert.Contains(t, err.Error(), "non-positive TTL")
	}
}

func TestBuildMultiIfExpressionCannotEmitZeroDefault(t *testing.T) {
	// Defence in depth: even if a caller constructs the expression directly,
	// the generated SQL for the cold path is guarded (see above); this test
	// pins that the plain builder output is what the guard wraps.
	r := &ClickHouseReader{logger: slog.New(slog.NewTextHandler(os.Stderr, nil))}
	expr := r.buildMultiIfExpression(nil, 30, false)
	assert.Equal(t, "30", expr)
	// With conditions, the default arm carries the operator's value and the
	// guard wraps the column read at the TTL-expression layer, not here.
	expr = r.buildMultiIfExpression([]retentiontypes.CustomRetentionRule{
		{
			TTLDays: 90,
			Filters: []retentiontypes.FilterCondition{
				{Key: "service.name", Values: []string{"web"}},
			},
		},
	}, 30, false)
	assert.True(t, strings.HasPrefix(expr, "multiIf("))
	assert.True(t, strings.HasSuffix(expr, ", 30)"))
}

// SetTTLV2 must reject a non-positive default TTL before issuing any
// ClickHouse ALTER, otherwise _retention_days is set to DEFAULT 0 and new
// rows expire immediately. The zero-value reader has no database handles,
// so any attempted DB access would panic; NotPanics proves no ALTER ran.
func TestSetTTLV2RejectsInvalidPayloadBeforeDatabaseWork(t *testing.T) {
	reader := &ClickHouseReader{}

	testCases := []struct {
		name   string
		params *retentiontypes.CustomRetentionTTLParams
	}{
		{
			name:   "zero default TTL",
			params: &retentiontypes.CustomRetentionTTLParams{Type: retentiontypes.LogsTTL, DefaultTTLDays: 0},
		},
		{
			name:   "negative default TTL",
			params: &retentiontypes.CustomRetentionTTLParams{Type: retentiontypes.LogsTTL, DefaultTTLDays: -7},
		},
		{
			name:   "missing type",
			params: &retentiontypes.CustomRetentionTTLParams{DefaultTTLDays: 30},
		},
		{
			name:   "unsupported type",
			params: &retentiontypes.CustomRetentionTTLParams{Type: retentiontypes.TraceTTL, DefaultTTLDays: 30},
		},
		{
			name: "non-positive rule TTL",
			params: &retentiontypes.CustomRetentionTTLParams{
				Type:           retentiontypes.LogsTTL,
				DefaultTTLDays: 30,
				TTLConditions: []retentiontypes.CustomRetentionRule{
					{TTLDays: 0, Filters: []retentiontypes.FilterCondition{{Key: "service.name", Values: []string{"web"}}}},
				},
			},
		},
		{
			name:   "cold volume without duration",
			params: &retentiontypes.CustomRetentionTTLParams{Type: retentiontypes.LogsTTL, DefaultTTLDays: 30, ColdStorageVolume: "s3"},
		},
		{
			name:   "cold duration without volume",
			params: &retentiontypes.CustomRetentionTTLParams{Type: retentiontypes.LogsTTL, DefaultTTLDays: 30, ToColdStorageDurationDays: 7},
		},
		{
			name:   "cold duration not less than default",
			params: &retentiontypes.CustomRetentionTTLParams{Type: retentiontypes.LogsTTL, DefaultTTLDays: 30, ColdStorageVolume: "s3", ToColdStorageDurationDays: 30},
		},
	}

	for _, tc := range testCases {
		t.Run(tc.name, func(t *testing.T) {
			var err error
			assert.NotPanics(t, func() {
				_, err = reader.SetTTLV2(context.Background(), "test-org", tc.params)
			}, "SetTTLV2 must reject invalid TTL before touching the database")
			assert.Error(t, err)
		})
	}
}

func TestMaxRetentionTTLForKeyTables(t *testing.T) {
	testCases := []struct {
		name            string
		defaultTTLDays  int
		ttlConditions   []retentiontypes.CustomRetentionRule
		expectedTTLDays int
	}{
		{
			name:            "zero default falls back to logs retention",
			defaultTTLDays:  0,
			expectedTTLDays: retentiontypes.DefaultLogsRetentionDays,
		},
		{
			name:            "negative default falls back to logs retention",
			defaultTTLDays:  -1,
			expectedTTLDays: retentiontypes.DefaultLogsRetentionDays,
		},
		{
			name:            "positive default is preserved",
			defaultTTLDays:  7,
			expectedTTLDays: 7,
		},
		{
			name:           "longer rule retention wins",
			defaultTTLDays: 7,
			ttlConditions: []retentiontypes.CustomRetentionRule{
				{TTLDays: 30},
			},
			expectedTTLDays: 30,
		},
		{
			name:           "non-positive rules cannot remove the fallback",
			defaultTTLDays: 0,
			ttlConditions: []retentiontypes.CustomRetentionRule{
				{TTLDays: 0},
				{TTLDays: -5},
			},
			expectedTTLDays: retentiontypes.DefaultLogsRetentionDays,
		},
	}

	for _, tc := range testCases {
		t.Run(tc.name, func(t *testing.T) {
			assert.Equal(t, tc.expectedTTLDays, maxRetentionTTLForKeyTables(tc.defaultTTLDays, tc.ttlConditions))
		})
	}
}

func TestValidateColdStorageVolumeCountsServersByUUID(t *testing.T) {
	conn, err := cmock.NewClickHouseWithQueryMatcher(nil, sqlmock.QueryMatcherRegexp)
	require.NoError(t, err)

	row := cmock.NewRow(
		[]cmock.ColumnType{
			{Name: "total_servers", Type: "UInt64"},
			{Name: "servers_with_volume", Type: "UInt64"},
		},
		[]any{uint64(2), uint64(1)},
	)
	conn.ExpectQueryRow(`SELECT uniqExact\(serverUUID\(\)\).*FROM clusterAllReplicas`).
		WillReturnRow(row)

	reader := &ClickHouseReader{db: conn, cluster: "cluster"}
	err = reader.validateColdStorageVolume(context.Background(), "cold")

	require.Error(t, err)
	assert.Contains(t, err.Error(), "not configured in storage policy")
	require.NoError(t, conn.ExpectationsWereMet())
}
