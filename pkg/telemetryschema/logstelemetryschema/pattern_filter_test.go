package logstelemetryschema

import (
	"context"
	"testing"

	qbtypes "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
	"github.com/huandu/go-sqlbuilder"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestPatternID(t *testing.T) {
	testCases := []struct {
		name     string
		template string
		want     uint64
	}{
		{name: "Wildcard", template: "auth <*>", want: 5564266107741400479},
		{name: "Empty", template: "", want: 14695981039346656037},
	}
	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			assert.Equal(t, testCase.want, PatternID(testCase.template))
		})
	}
}

func TestPatternCondition(t *testing.T) {
	testCases := []struct {
		name     string
		patterns []string
		query    qbtypes.QueryInfo
		negated  bool
		contains []string
		excludes []string
		wantErr  bool
	}{
		{
			name:     "OnePattern_MapsLogIDsOfPatternAndOlderIDs",
			patterns: []string{"auth <*>"},
			query:    qbtypes.QueryInfo{StartNs: 1796243100000000000, EndNs: 1796243700000000000},
			contains: []string{
				"(ts_bucket_start, resource_fingerprint) IN (SELECT DISTINCT ts_bucket_start, resource_fingerprint FROM signoz_logs.log_pattern_mappings WHERE (pattern_id GLOBAL IN (",
				"id IN (SELECT log_id FROM signoz_logs.log_pattern_mappings WHERE (pattern_id GLOBAL IN (",
				"arrayJoin([5564266107741400479])",
				"OR pattern_id GLOBAL IN (SELECT from_id FROM (SELECT from_id, argMax(to_id, window_id) AS to_id FROM signoz_logs.distributed_log_pattern_evolutions GROUP BY from_id) WHERE to_id GLOBAL IN (",
				"ts_bucket_start >= ?", "timestamp >= ?", "ts_bucket_start <= ?", "timestamp <= ?",
			},
		},
		{
			name:     "TwoPatterns_OneIDList",
			patterns: []string{"auth <*>", ""},
			contains: []string{"arrayJoin([5564266107741400479, 14695981039346656037])"},
		},
		{
			name:     "Negated_IDsOnly",
			patterns: []string{"auth <*>"},
			negated:  true,
			contains: []string{"id IN (SELECT log_id FROM signoz_logs.log_pattern_mappings WHERE (pattern_id GLOBAL IN ("},
			excludes: []string{"resource_fingerprint"},
		},
		{name: "NoPattern_Rejected", wantErr: true},
	}
	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			sb := sqlbuilder.NewSelectBuilder()
			condition, err := (&storage{}).PatternCondition(context.Background(), testCase.query, testCase.patterns, testCase.negated, sb)
			if testCase.wantErr {
				assert.Error(t, err)
				return
			}
			require.NoError(t, err)
			sql, _ := sb.Select("1").Where(condition).BuildWithFlavor(sqlbuilder.ClickHouse)
			for _, fragment := range testCase.contains {
				assert.Contains(t, sql, fragment)
			}
			for _, fragment := range testCase.excludes {
				assert.NotContains(t, sql, fragment)
			}
		})
	}
}
