package telemetrymetadata

import (
	"context"
	"sync"
	"testing"
	"time"

	cmock "github.com/SigNoz/clickhouse-go-mock"
	"github.com/SigNoz/signoz/pkg/cache"
	"github.com/SigNoz/signoz/pkg/cache/cachetest"
	"github.com/SigNoz/signoz/pkg/flagger/flaggertest"
	"github.com/SigNoz/signoz/pkg/instrumentation/instrumentationtest"
	"github.com/SigNoz/signoz/pkg/telemetrystore"
	"github.com/SigNoz/signoz/pkg/telemetrystore/telemetrystoretest"
	"github.com/SigNoz/signoz/pkg/types/metrictypes"
	"github.com/SigNoz/signoz/pkg/valuer"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func createTestTemporalityCache(t *testing.T) cache.Cache {
	t.Helper()
	c, err := cachetest.New(cache.Config{
		Provider: "memory",
		Memory: cache.Memory{
			NumCounters: 1000,
			MaxCost:     1 << 20,
		},
	})
	require.NoError(t, err)
	return c
}

func expectTemporalityDBQuery(mock cmock.ClickConnMockCommon, metricName string, temporality metrictypes.Temporality, metricType metrictypes.Type, isMonotonic bool) {
	tsCols := []cmock.ColumnType{
		{Name: "metric_name", Type: "String"},
		{Name: "temporality", Type: "String"},
		{Name: "type", Type: "String"},
		{Name: "is_monotonic", Type: "Bool"},
	}
	var tsRows [][]any
	if temporality != metrictypes.Unknown || metricType != metrictypes.UnspecifiedType {
		tsRows = [][]any{{metricName, temporality, metricType, isMonotonic}}
	}
	mock.ExpectQuery(`SELECT metric_name, temporality, any\(type\) AS type, argMax\(is_monotonic, unix_milli\) as is_monotonic FROM signoz_metrics\.`).
		WithArgs([]string{metricName}, nil, nil).
		WillReturnRows(cmock.NewRows(tsCols, tsRows))

	mock.ExpectQuery(`SELECT metric_name, argMax\(temporality, unix_milli\) as temporality, any\(type\) AS type, argMax\(is_monotonic, unix_milli\) as is_monotonic FROM signoz_meter\.`).
		WithArgs([]string{metricName}).
		WillReturnRows(cmock.NewRows(tsCols, nil))
}

func TestFetchTemporalityAndTypeMulti_CacheHitFresh(t *testing.T) {
	mockTelemetryStore := telemetrystoretest.New(telemetrystore.Config{}, &regexMatcher{})
	mock := mockTelemetryStore.Mock()
	memCache := createTestTemporalityCache(t)

	currentTime := time.Unix(1_700_000_000, 0)
	var mu sync.Mutex

	store := NewTelemetryMetaStore(
		instrumentationtest.New().ToProviderSettings(),
		mockTelemetryStore,
		flaggertest.New(t),
		WithCache(memCache),
		WithTemporalityCacheConfig(TemporalityCacheConfig{
			KnownSoftTTL:   10 * time.Minute,
			KnownHardTTL:   30 * time.Minute,
			UnknownSoftTTL: 30 * time.Second,
			UnknownHardTTL: 2 * time.Minute,
			JitterFraction: 0,
		}),
	).(*telemetryMetaStore)
	store.now = func() time.Time {
		mu.Lock()
		defer mu.Unlock()
		return currentTime
	}

	orgID := valuer.GenerateUUID()
	expectTemporalityDBQuery(mock, "http_requests_total", metrictypes.Cumulative, metrictypes.SumType, true)

	// First call: cache miss -> queries ClickHouse and populates cache.
	temps, types, _, err := store.FetchTemporalityAndTypeMulti(context.Background(), orgID, 1000, 2000, "http_requests_total")
	require.NoError(t, err)
	assert.Equal(t, metrictypes.Cumulative, temps["http_requests_total"])
	assert.Equal(t, metrictypes.SumType, types["http_requests_total"])
	require.NoError(t, mock.ExpectationsWereMet())

	// Advance time within softTTL -> second call must hit cache with zero DB queries.
	mu.Lock()
	currentTime = currentTime.Add(5 * time.Minute)
	mu.Unlock()

	temps, types, _, err = store.FetchTemporalityAndTypeMulti(context.Background(), orgID, 3000, 4000, "http_requests_total")
	require.NoError(t, err)
	assert.Equal(t, metrictypes.Cumulative, temps["http_requests_total"])
	assert.Equal(t, metrictypes.SumType, types["http_requests_total"])
	require.NoError(t, mock.ExpectationsWereMet())
}

func TestFetchTemporalityAndTypeMulti_SoftTTLStaleRefresh(t *testing.T) {
	mockTelemetryStore := telemetrystoretest.New(telemetrystore.Config{}, &regexMatcher{})
	mock := mockTelemetryStore.Mock()
	memCache := createTestTemporalityCache(t)

	currentTime := time.Unix(1_700_000_000, 0)
	var mu sync.Mutex

	store := NewTelemetryMetaStore(
		instrumentationtest.New().ToProviderSettings(),
		mockTelemetryStore,
		flaggertest.New(t),
		WithCache(memCache),
		WithTemporalityCacheConfig(TemporalityCacheConfig{
			KnownSoftTTL:   10 * time.Minute,
			KnownHardTTL:   30 * time.Minute,
			UnknownSoftTTL: 30 * time.Second,
			UnknownHardTTL: 2 * time.Minute,
			JitterFraction: 0,
		}),
	).(*telemetryMetaStore)
	store.now = func() time.Time {
		mu.Lock()
		defer mu.Unlock()
		return currentTime
	}

	orgID := valuer.GenerateUUID()
	expectTemporalityDBQuery(mock, "req_latency", metrictypes.Cumulative, metrictypes.HistogramType, false)

	temps, _, _, err := store.FetchTemporalityAndTypeMulti(context.Background(), orgID, 1000, 2000, "req_latency")
	require.NoError(t, err)
	assert.Equal(t, metrictypes.Cumulative, temps["req_latency"])
	require.NoError(t, mock.ExpectationsWereMet())

	// Move past softTTL (10m) but before hardTTL (30m).
	mu.Lock()
	currentTime = currentTime.Add(15 * time.Minute)
	mu.Unlock()

	// Background refresh will see Delta now.
	expectTemporalityDBQuery(mock, "req_latency", metrictypes.Delta, metrictypes.HistogramType, false)

	// Stale hit returns immediately with the cached Cumulative value while kicking off background refresh.
	temps, _, _, err = store.FetchTemporalityAndTypeMulti(context.Background(), orgID, 3000, 4000, "req_latency")
	require.NoError(t, err)
	assert.Equal(t, metrictypes.Cumulative, temps["req_latency"])

	// Wait for background refresh goroutine to finish before checking mock expectations.
	inFlightKey := temporalityInFlightKey(orgID, false, "req_latency")
	require.Eventually(t, func() bool {
		_, loaded := store.temporalityInFlight.Load(inFlightKey)
		return !loaded
	}, 2*time.Second, 10*time.Millisecond)
	require.NoError(t, mock.ExpectationsWereMet())

	// Subsequent call returns the refreshed Delta value from cache with no additional DB query.
	gotTemps, _, _, callErr := store.FetchTemporalityAndTypeMulti(context.Background(), orgID, 3000, 4000, "req_latency")
	require.NoError(t, callErr)
	assert.Equal(t, metrictypes.Delta, gotTemps["req_latency"])
	require.NoError(t, mock.ExpectationsWereMet())
}

func TestFetchTemporalityAndTypeMulti_HardTTLExpired(t *testing.T) {
	mockTelemetryStore := telemetrystoretest.New(telemetrystore.Config{}, &regexMatcher{})
	mock := mockTelemetryStore.Mock()
	memCache := createTestTemporalityCache(t)

	currentTime := time.Unix(1_700_000_000, 0)
	var mu sync.Mutex

	store := NewTelemetryMetaStore(
		instrumentationtest.New().ToProviderSettings(),
		mockTelemetryStore,
		flaggertest.New(t),
		WithCache(memCache),
		WithTemporalityCacheConfig(TemporalityCacheConfig{
			KnownSoftTTL:   10 * time.Minute,
			KnownHardTTL:   30 * time.Minute,
			UnknownSoftTTL: 30 * time.Second,
			UnknownHardTTL: 2 * time.Minute,
			JitterFraction: 0,
		}),
	).(*telemetryMetaStore)
	store.now = func() time.Time {
		mu.Lock()
		defer mu.Unlock()
		return currentTime
	}

	orgID := valuer.GenerateUUID()
	expectTemporalityDBQuery(mock, "cpu_usage", metrictypes.Cumulative, metrictypes.GaugeType, false)

	temps, _, _, err := store.FetchTemporalityAndTypeMulti(context.Background(), orgID, 1000, 2000, "cpu_usage")
	require.NoError(t, err)
	assert.Equal(t, metrictypes.Cumulative, temps["cpu_usage"])
	require.NoError(t, mock.ExpectationsWereMet())

	// Move past hardTTL (30m): entry is treated as expired, so DB is queried synchronously.
	mu.Lock()
	currentTime = currentTime.Add(35 * time.Minute)
	mu.Unlock()

	expectTemporalityDBQuery(mock, "cpu_usage", metrictypes.Delta, metrictypes.GaugeType, false)

	temps, _, _, err = store.FetchTemporalityAndTypeMulti(context.Background(), orgID, 3000, 4000, "cpu_usage")
	require.NoError(t, err)
	assert.Equal(t, metrictypes.Delta, temps["cpu_usage"])
	require.NoError(t, mock.ExpectationsWereMet())
}

func TestFetchTemporalityAndTypeMulti_UnknownUsesShorterTTL(t *testing.T) {
	mockTelemetryStore := telemetrystoretest.New(telemetrystore.Config{}, &regexMatcher{})
	mock := mockTelemetryStore.Mock()
	memCache := createTestTemporalityCache(t)

	currentTime := time.Unix(1_700_000_000, 0)
	var mu sync.Mutex

	store := NewTelemetryMetaStore(
		instrumentationtest.New().ToProviderSettings(),
		mockTelemetryStore,
		flaggertest.New(t),
		WithCache(memCache),
		WithTemporalityCacheConfig(TemporalityCacheConfig{
			KnownSoftTTL:   15 * time.Minute,
			KnownHardTTL:   1 * time.Hour,
			UnknownSoftTTL: 30 * time.Second,
			UnknownHardTTL: 2 * time.Minute,
			JitterFraction: 0,
		}),
	).(*telemetryMetaStore)
	store.now = func() time.Time {
		mu.Lock()
		defer mu.Unlock()
		return currentTime
	}

	orgID := valuer.GenerateUUID()
	expectTemporalityDBQuery(mock, "new_metric", metrictypes.Unknown, metrictypes.UnspecifiedType, false)

	temps, types, _, err := store.FetchTemporalityAndTypeMulti(context.Background(), orgID, 1000, 2000, "new_metric")
	require.NoError(t, err)
	assert.Equal(t, metrictypes.Unknown, temps["new_metric"])
	assert.Equal(t, metrictypes.UnspecifiedType, types["new_metric"])
	require.NoError(t, mock.ExpectationsWereMet())

	// Advance 3m (past UnknownHardTTL 2m, well below KnownSoftTTL 15m) -> must re-query synchronously.
	mu.Lock()
	currentTime = currentTime.Add(3 * time.Minute)
	mu.Unlock()

	expectTemporalityDBQuery(mock, "new_metric", metrictypes.Delta, metrictypes.SumType, true)

	temps, types, _, err = store.FetchTemporalityAndTypeMulti(context.Background(), orgID, 3000, 4000, "new_metric")
	require.NoError(t, err)
	assert.Equal(t, metrictypes.Delta, temps["new_metric"])
	assert.Equal(t, metrictypes.SumType, types["new_metric"])
	require.NoError(t, mock.ExpectationsWereMet())
}

func TestApplyJitter(t *testing.T) {
	base := 10 * time.Minute
	fraction := 0.1
	minExpected := time.Duration(float64(base) * (1.0 - fraction))
	maxExpected := time.Duration(float64(base) * (1.0 + fraction))

	for range 100 {
		got := applyJitter(base, fraction)
		assert.GreaterOrEqual(t, got, minExpected)
		assert.LessOrEqual(t, got, maxExpected)
	}
	assert.Equal(t, base, applyJitter(base, 0))
}
