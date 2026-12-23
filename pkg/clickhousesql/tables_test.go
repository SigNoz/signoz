package clickhousesql

import (
	"testing"

	"github.com/stretchr/testify/assert"
)

func TestReadLocalTables(t *testing.T) {
	testCases := []struct {
		name      string
		statement string
		expected  string
	}{
		{
			name:      "EveryTable_Replaced",
			statement: "WITH r AS (SELECT fingerprint FROM signoz_logs.distributed_logs_v2_resource) SELECT body FROM signoz_logs.distributed_logs_v2 WHERE resource_fingerprint GLOBAL IN (SELECT fingerprint FROM r)",
			expected:  "WITH r AS (SELECT fingerprint FROM signoz_logs.logs_v2_resource) SELECT body FROM signoz_logs.logs_v2 WHERE resource_fingerprint GLOBAL IN (SELECT fingerprint FROM r)",
		},
		{
			name:      "LocalTable_Unchanged",
			statement: "SELECT 1 FROM signoz_metrics.time_series_v4",
			expected:  "SELECT 1 FROM signoz_metrics.time_series_v4",
		},
		{
			name:      "OtherDatabase_Unchanged",
			statement: "SELECT 1 FROM mine.distributed_logs, my_signoz_logs.distributed_logs",
			expected:  "SELECT 1 FROM mine.distributed_logs, my_signoz_logs.distributed_logs",
		},
		{
			name:      "Literal_Unchanged",
			statement: `SELECT 1 FROM signoz_logs.distributed_logs_v2 WHERE body = 'it\'s signoz_logs.distributed_logs_v2' OR body = 'it''s signoz_logs.distributed_logs_v2'`,
			expected:  `SELECT 1 FROM signoz_logs.logs_v2 WHERE body = 'it\'s signoz_logs.distributed_logs_v2' OR body = 'it''s signoz_logs.distributed_logs_v2'`,
		},
		{
			name:      "QuotedIdentifier_Unchanged",
			statement: "SELECT resource.`signoz_logs.distributed_a`, \"signoz_logs.distributed_b\" FROM signoz_logs.distributed_logs_v2",
			expected:  "SELECT resource.`signoz_logs.distributed_a`, \"signoz_logs.distributed_b\" FROM signoz_logs.logs_v2",
		},
		{
			name:      "UnclosedQuote_Unchanged",
			statement: `SELECT 'signoz_logs.distributed_logs_v2\`,
			expected:  `SELECT 'signoz_logs.distributed_logs_v2\`,
		},
		{
			name:      "Empty",
			statement: "",
			expected:  "",
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			assert.Equal(t, testCase.expected, ReadLocalTables(testCase.statement))
		})
	}
}
