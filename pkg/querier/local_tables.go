package querier

import (
	"context"
	"sync"
	"time"

	"github.com/ClickHouse/clickhouse-go/v2"
	"github.com/ClickHouse/clickhouse-go/v2/lib/driver"
	"github.com/SigNoz/signoz/pkg/clickhousesql"
	"github.com/SigNoz/signoz/pkg/telemetrystore"
)

const (
	// shardCheckInterval is how long the data of a newly added shard can stay unread.
	shardCheckInterval = time.Minute
	shardCheckTimeout  = 5 * time.Second
)

// localTablesStore runs its queries on the local tables while the cluster has a single
// shard. ClickHouse plans a query on a distributed table once more for every shard, which
// takes longer than reading the data of a small query.
type localTablesStore struct {
	telemetrystore.TelemetryStore
	now func() time.Time

	mu            sync.Mutex
	isSingleShard bool
	checkAt       time.Time
}

type localTablesConn struct {
	clickhouse.Conn
	store *localTablesStore
}

func newLocalTablesStore(store telemetrystore.TelemetryStore) *localTablesStore {
	return &localTablesStore{TelemetryStore: store, now: time.Now}
}

func (s *localTablesStore) ClickhouseDB() clickhouse.Conn {
	return &localTablesConn{Conn: s.TelemetryStore.ClickhouseDB(), store: s}
}

func (c *localTablesConn) Query(ctx context.Context, query string, args ...any) (driver.Rows, error) {
	if c.store.hasSingleShard(ctx) {
		query = clickhousesql.ReadLocalTables(query)
	}
	return c.Conn.Query(ctx, query, args...)
}

// hasSingleShard reports whether the server holds all the data of the cluster. It is
// false when the server does not say.
func (s *localTablesStore) hasSingleShard(ctx context.Context) bool {
	s.mu.Lock()
	defer s.mu.Unlock()

	if s.now().Before(s.checkAt) {
		return s.isSingleShard
	}

	// the answer is shared, so it must not depend on the caller staying around
	ctx, cancel := context.WithTimeout(context.WithoutCancel(ctx), shardCheckTimeout)
	defer cancel()

	var isSingleShard uint8
	err := s.TelemetryStore.ClickhouseDB().
		QueryRow(ctx, "SELECT max(shard_num) = 1 AND countIf(is_local) > 0 FROM system.clusters WHERE cluster = ?", s.Cluster()).
		Scan(&isSingleShard)

	s.isSingleShard = err == nil && isSingleShard == 1
	s.checkAt = s.now().Add(shardCheckInterval)
	return s.isSingleShard
}
