package querier

import (
	"cmp"
	"context"
	"fmt"
	"log/slog"
	"math/rand/v2"
	"slices"
	"strconv"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/ClickHouse/clickhouse-go/v2"
	"github.com/ClickHouse/clickhouse-go/v2/lib/driver"
	cmock "github.com/SigNoz/clickhouse-go-mock"
	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/telemetrystore"
	qbtypes "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
	"github.com/SigNoz/signoz/pkg/types/telemetrystoretypes"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/SigNoz/signoz/pkg/valuer"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

const listTestEndMS = uint64(1_700_000_000_000)

// listStore answers the statements of listStatementBuilder from timestamps kept in memory.
type listStore struct {
	telemetrystore.TelemetryStore
	clickhouse.Conn

	timestamps []uint64
	// block makes the queries before this timestamp wait until they are canceled.
	block uint64
	// fail makes the queries starting before this timestamp fail.
	fail uint64

	mu                           sync.Mutex
	queries, running, mostAtOnce int
	canceled                     sync.WaitGroup
	// log has the kind of each query and the rows it returned or counted.
	log []string
}

type listStatementBuilder struct {
	guard *qbtypes.CostGuard
}

func (b listStatementBuilder) Build(_ context.Context, _ valuer.UUID, start, end uint64, _ qbtypes.RequestType, query qbtypes.QueryBuilderQuery[qbtypes.LogAggregation], _ map[string]qbtypes.VariableItem) (*qbtypes.Statement, error) {
	return &qbtypes.Statement{
		Query:     "list",
		Args:      []any{start, end, query.Order[0].Direction == qbtypes.OrderDirectionAsc, query.Limit, query.Offset},
		CostGuard: b.guard,
	}, nil
}

func (s *listStore) ClickhouseDB() clickhouse.Conn { return s }

func (s *listStore) Estimate(context.Context, string, ...any) ([]telemetrystoretypes.EstimateEntry, error) {
	return []telemetrystoretypes.EstimateEntry{{Rows: 10}}, nil
}

func (s *listStore) Query(ctx context.Context, query string, args ...any) (driver.Rows, error) {
	start, end, asc, limit, offset := args[0].(uint64), args[1].(uint64), args[2].(bool), args[3].(int), args[4].(int)

	s.mu.Lock()
	s.queries++
	s.running++
	s.mostAtOnce = max(s.mostAtOnce, s.running)
	s.mu.Unlock()

	defer func() {
		s.mu.Lock()
		s.running--
		s.mu.Unlock()
	}()

	if end <= s.block {
		defer s.canceled.Done()
		<-ctx.Done()
		return nil, ctx.Err()
	}
	if start < s.fail {
		return nil, errors.NewInternalf(errors.CodeInternal, "scan failed")
	}

	time.Sleep(time.Duration(rand.IntN(300)) * time.Microsecond)

	page := pageOf(s.timestamps, start, end, asc, limit, offset)
	kind := "list"
	if strings.HasPrefix(query, "SELECT count()") {
		kind = "count"
	}

	s.mu.Lock()
	s.log = append(s.log, fmt.Sprintf("%s %d", kind, len(page)))
	s.mu.Unlock()

	if kind == "count" {
		return cmock.NewRows([]cmock.ColumnType{{Name: "list_rows", Type: "UInt64"}}, [][]any{{uint64(len(page))}}), nil
	}

	var values [][]any
	for _, ts := range page {
		values = append(values, []any{time.UnixMilli(int64(ts)), strconv.FormatUint(ts, 10)})
	}
	return cmock.NewRows([]cmock.ColumnType{{Name: "timestamp", Type: "DateTime"}, {Name: "id", Type: "String"}}, values), nil
}

func pageOf(timestamps []uint64, start, end uint64, asc bool, limit, offset int) []uint64 {
	var page []uint64
	for _, ts := range timestamps {
		if ts >= start && ts < end {
			page = append(page, ts)
		}
	}
	slices.SortFunc(page, func(a, b uint64) int {
		if asc {
			return cmp.Compare(a, b)
		}
		return cmp.Compare(b, a)
	})

	page = page[min(offset, len(page)):]
	return page[:min(limit, len(page))]
}

func newListQuery(store *listStore, guard *qbtypes.CostGuard, hours uint64, asc bool, limit, offset int) *builderQuery[qbtypes.LogAggregation] {
	direction := qbtypes.OrderDirectionDesc
	if asc {
		direction = qbtypes.OrderDirectionAsc
	}

	return newBuilderQuery[qbtypes.LogAggregation](slog.New(slog.DiscardHandler), store, valuer.GenerateUUID(), listStatementBuilder{guard: guard}, qbtypes.QueryTypeBuilder,
		qbtypes.QueryBuilderQuery[qbtypes.LogAggregation]{
			Name:   "A",
			Signal: telemetrytypes.SignalLogs,
			Limit:  limit,
			Offset: offset,
			Order: []qbtypes.OrderBy{{
				Key:       qbtypes.OrderByKey{TelemetryFieldKey: telemetrytypes.TelemetryFieldKey{Name: "timestamp"}},
				Direction: direction,
			}},
		},
		qbtypes.TimeRange{From: listTestEndMS - hours*uint64(time.Hour.Milliseconds()), To: listTestEndMS}, qbtypes.RequestTypeRaw, nil, builderConfig{})
}

func TestExecuteWindowList_SamePageAsOneQuery(t *testing.T) {
	mostAtOnce := 0

	for i := range 400 {
		rng := rand.New(rand.NewPCG(1, uint64(i)))
		hours := 1 + rng.Uint64N(72)
		limit, offset, asc := 1+rng.IntN(40), rng.IntN(3)*rng.IntN(30), rng.IntN(2) == 0
		from := listTestEndMS - hours*uint64(time.Hour.Milliseconds())

		unique := map[uint64]struct{}{}
		for range rng.IntN(120) {
			unique[from+rng.Uint64N((listTestEndMS-from)/1000)*1000] = struct{}{}
		}
		store := &listStore{}
		for ts := range unique {
			store.timestamps = append(store.timestamps, ts)
		}

		result, err := newListQuery(store, nil, hours, asc, limit, offset).executeWindowList(t.Context())
		require.NoError(t, err)

		var actual []uint64
		for _, row := range result.Value.(*qbtypes.RawData).Rows {
			actual = append(actual, uint64(row.Timestamp.UnixMilli()))
		}
		expected := pageOf(store.timestamps, from, listTestEndMS, asc, limit, offset)
		require.Equal(t, len(expected), len(actual), "case %d", i)
		for j := range expected {
			require.Equal(t, expected[j], actual[j], "case %d row %d", i, j)
		}
		assert.Equal(t, len(expected) == limit, result.Value.(*qbtypes.RawData).NextCursor != "")

		store.mu.Lock()
		mostAtOnce = max(mostAtOnce, store.mostAtOnce)
		store.mu.Unlock()
	}

	assert.Equal(t, maxConcurrentListBuckets, mostAtOnce)
}

func TestExecuteWindowList_OffsetSkipsInClickHouse(t *testing.T) {
	hour := uint64(time.Hour.Milliseconds())
	store := &listStore{}
	for i := range uint64(30) {
		// 10 rows in the newest hour, then 20 two hours before
		age := 1000 * (i + 1)
		if i >= 10 {
			age += 2 * hour
		}
		store.timestamps = append(store.timestamps, listTestEndMS-age)
	}

	testCases := []struct {
		name            string
		offset          int
		expectedQueries []string
	}{
		{name: "InsideFirstBucket", offset: 6, expectedQueries: []string{"list 4", "list 1"}},
		{name: "PastFirstBucket", offset: 12, expectedQueries: []string{"list 0", "count 10", "list 5"}},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			store.log = nil

			result, err := newListQuery(store, nil, 4, false, 5, testCase.offset).executeWindowList(t.Context())
			require.NoError(t, err)

			rows := result.Value.(*qbtypes.RawData).Rows
			require.Len(t, rows, 5)
			assert.Equal(t, store.timestamps[testCase.offset], uint64(rows[0].Timestamp.UnixMilli()))
			assert.Equal(t, testCase.expectedQueries, store.log)
		})
	}
}

func TestExecuteWindowList_CancelsBucketsNotNeeded(t *testing.T) {
	hour := uint64(time.Hour.Milliseconds())
	store := &listStore{block: listTestEndMS - 3*hour}
	for i := range uint64(20) {
		store.timestamps = append(store.timestamps, listTestEndMS-hour-1000*(i+1))
	}
	store.canceled.Add(2)

	result, err := newListQuery(store, nil, 72, false, 10, 0).executeWindowList(t.Context())
	require.NoError(t, err)
	assert.Len(t, result.Value.(*qbtypes.RawData).Rows, 10)
	store.canceled.Wait()
}

func TestExecuteWindowList_GuardedBucketsOneByOne(t *testing.T) {
	store := &listStore{}
	_, err := newListQuery(store, &qbtypes.CostGuard{MaxScanRows: 1000}, 72, false, 10, 0).executeWindowList(t.Context())
	require.NoError(t, err)
	assert.Equal(t, 1, store.mostAtOnce)
	assert.Equal(t, 7, store.queries)

	_, err = newListQuery(&listStore{}, &qbtypes.CostGuard{MaxScanRows: 25}, 72, false, 10, 0).executeWindowList(t.Context())
	assert.True(t, errors.Ast(err, errors.TypeInvalidInput))
}

func TestExecuteWindowList_Error(t *testing.T) {
	_, err := newListQuery(&listStore{fail: listTestEndMS - 5*uint64(time.Hour.Milliseconds())}, nil, 72, false, 10, 0).executeWindowList(t.Context())
	assert.True(t, errors.Ast(err, errors.TypeInternal))
}
