package querier

import (
	"testing"
	"time"

	"github.com/DATA-DOG/go-sqlmock"
	cmock "github.com/SigNoz/clickhouse-go-mock"
	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/telemetrystore"
	"github.com/SigNoz/signoz/pkg/telemetrystore/telemetrystoretest"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

const shardCheckStatement = "SELECT max(shard_num) = 1 AND countIf(is_local) > 0 FROM system.clusters WHERE cluster = ?"

func TestLocalTablesStore(t *testing.T) {
	type query struct {
		after    time.Duration
		check    any // the answer or the error of the shard check, nil when none is expected
		expected string
	}

	const distributed, local = "SELECT 1 FROM signoz_logs.distributed_logs_v2", "SELECT 1 FROM signoz_logs.logs_v2"

	testCases := []struct {
		name    string
		queries []query
	}{
		{
			name:    "SingleShard_Local",
			queries: []query{{check: uint8(1), expected: local}},
		},
		{
			name:    "SeveralShards_Distributed",
			queries: []query{{check: uint8(0), expected: distributed}},
		},
		{
			name:    "CheckFails_Distributed",
			queries: []query{{check: errors.NewInternalf(errors.CodeInternal, "no access"), expected: distributed}},
		},
		{
			name:    "WithinInterval_NotCheckedAgain",
			queries: []query{{check: uint8(1), expected: local}, {after: shardCheckInterval / 2, expected: local}},
		},
		{
			name:    "ShardAdded_Distributed",
			queries: []query{{check: uint8(1), expected: local}, {after: shardCheckInterval, check: uint8(0), expected: distributed}},
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			clickhouse := telemetrystoretest.New(telemetrystore.Config{}, sqlmock.QueryMatcherEqual)
			store := newLocalTablesStore(clickhouse)
			now := time.Now()
			store.now = func() time.Time { return now }

			for _, query := range testCase.queries {
				now = now.Add(query.after)

				if query.check != nil {
					answer, isAnswer := query.check.(uint8)
					expected := clickhouse.Mock().ExpectQueryRow(shardCheckStatement).
						WillReturnRow(cmock.NewRow([]cmock.ColumnType{{Name: "single", Type: "UInt8"}}, []any{answer}))
					if !isAnswer {
						expected.WillReturnError(query.check.(error))
					}
				}
				clickhouse.Mock().ExpectQuery(query.expected).WillReturnRows(cmock.NewRows([]cmock.ColumnType{{Name: "1", Type: "UInt8"}}, nil))

				rows, err := store.ClickhouseDB().Query(t.Context(), distributed)
				require.NoError(t, err)
				require.NoError(t, rows.Close())
			}

			assert.NoError(t, clickhouse.Mock().ExpectationsWereMet())
		})
	}
}
