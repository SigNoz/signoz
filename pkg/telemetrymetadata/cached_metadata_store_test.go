package telemetrymetadata

import (
	"context"
	"sync"
	"sync/atomic"
	"testing"
	"testing/synctest"
	"time"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/types/metrictypes"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

type countingMetadataStore struct {
	telemetrytypes.MetadataStore
	calls atomic.Int64
	err   error
	keys  []string
}

func (s *countingMetadataStore) GetKeysMulti(ctx context.Context, _ valuer.UUID, _ []*telemetrytypes.FieldKeySelector) (map[string][]*telemetrytypes.TelemetryFieldKey, bool, error) {
	s.calls.Add(1)
	time.Sleep(10 * time.Millisecond)
	if s.err != nil {
		return nil, false, s.err
	}
	if ctx.Err() != nil {
		return nil, false, ctx.Err()
	}

	keys := make(map[string][]*telemetrytypes.TelemetryFieldKey)
	for _, name := range s.keys {
		keys[name] = []*telemetrytypes.TelemetryFieldKey{{
			Name:       name,
			Evolutions: []*telemetrytypes.EvolutionEntry{{ColumnName: "attributes"}},
		}}
	}
	return keys, true, nil
}

func (s *countingMetadataStore) FetchTemporalityAndTypeMulti(_ context.Context, _ valuer.UUID, _, _ uint64, metricNames ...string) (map[string]metrictypes.Temporality, map[string]metrictypes.Type, map[string]bool, error) {
	s.calls.Add(1)
	temporalities, types := map[string]metrictypes.Temporality{}, map[string]metrictypes.Type{}
	for _, name := range metricNames {
		temporalities[name], types[name] = metrictypes.Delta, metrictypes.SumType
	}
	return temporalities, types, map[string]bool{}, nil
}

func (s *countingMetadataStore) PromotePaths(context.Context, telemetrytypes.EvolutionEntry, ...string) error {
	return nil
}

func exactSelector(name string) *telemetrytypes.FieldKeySelector {
	return &telemetrytypes.FieldKeySelector{Name: name, Signal: telemetrytypes.SignalTraces, SelectorMatchType: telemetrytypes.FieldSelectorMatchTypeExact}
}

func TestCachedKeysExpire(t *testing.T) {
	testCases := []struct {
		name     string
		stored   []string
		selected []string
		ttl      time.Duration
	}{
		{name: "Resolved_FullTTL", stored: []string{"a", "b"}, selected: []string{"a", "b"}, ttl: time.Minute},
		{name: "OneMissing_ShortTTL", stored: []string{"a"}, selected: []string{"a", "b"}, ttl: unresolvedCacheTTL},
		{name: "AllMissing_ShortTTL", selected: []string{"a"}, ttl: unresolvedCacheTTL},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			synctest.Test(t, func(t *testing.T) {
				base := &countingMetadataStore{keys: testCase.stored}
				store := newCachedMetadataStore(base, time.Minute)
				orgID := valuer.GenerateUUID()
				selectors := []*telemetrytypes.FieldKeySelector{}
				for _, name := range testCase.selected {
					selectors = append(selectors, exactSelector(name))
				}
				get := func() {
					keys, complete, err := store.GetKeysMulti(context.Background(), orgID, selectors)
					require.NoError(t, err)
					assert.True(t, complete)
					assert.Len(t, keys, len(testCase.stored))
				}

				get()
				time.Sleep(testCase.ttl - time.Second)
				get()
				assert.Equal(t, int64(1), base.calls.Load())

				time.Sleep(2 * time.Second)
				get()
				assert.Equal(t, int64(2), base.calls.Load())
			})
		})
	}
}

func TestCachedKeysAreCopies(t *testing.T) {
	base := &countingMetadataStore{keys: []string{"a"}}
	store := newCachedMetadataStore(base, time.Minute)
	orgID := valuer.GenerateUUID()
	selectors := []*telemetrytypes.FieldKeySelector{exactSelector("a")}

	for range 3 {
		keys, _, err := store.GetKeysMulti(context.Background(), orgID, selectors)
		require.NoError(t, err)
		require.Len(t, keys, 1)
		require.Len(t, keys["a"], 1)
		assert.False(t, keys["a"][0].Materialized)
		assert.Equal(t, "attributes", keys["a"][0].Evolutions[0].ColumnName)

		keys["a"][0].Materialized = true
		keys["a"][0].Evolutions[0] = &telemetrytypes.EvolutionEntry{ColumnName: "changed"}
		keys["a"] = append(keys["a"], &telemetrytypes.TelemetryFieldKey{Name: "a"})
		keys["added"] = keys["a"]
	}
	assert.Equal(t, int64(1), base.calls.Load())
}

func TestCachedKeysAreScoped(t *testing.T) {
	base := &countingMetadataStore{keys: []string{"a"}}
	store := newCachedMetadataStore(base, time.Minute)
	orgID := valuer.GenerateUUID()

	contextSelector, limitSelector, metricSelector, laterSelector := exactSelector("a"), exactSelector("a"), exactSelector("a"), exactSelector("a")
	contextSelector.FieldContext = telemetrytypes.FieldContextResource
	limitSelector.Limit = 10
	metricSelector.MetricContext = &telemetrytypes.MetricContext{MetricName: "m"}
	laterSelector.StartUnixMilli = 1000

	lookups := []struct {
		orgID         valuer.UUID
		selector      *telemetrytypes.FieldKeySelector
		expectedCalls int64
	}{
		{orgID, exactSelector("a"), 1},
		{orgID, laterSelector, 1},
		{orgID, contextSelector, 2},
		{orgID, limitSelector, 3},
		{orgID, metricSelector, 4},
		{valuer.GenerateUUID(), exactSelector("a"), 5},
	}
	for _, lookup := range lookups {
		_, _, err := store.GetKeysMulti(context.Background(), lookup.orgID, []*telemetrytypes.FieldKeySelector{lookup.selector})
		require.NoError(t, err)
		assert.Equal(t, lookup.expectedCalls, base.calls.Load())
	}

	require.NoError(t, store.PromotePaths(context.Background(), telemetrytypes.EvolutionEntry{}, "a"))
	_, _, err := store.GetKeysMulti(context.Background(), orgID, []*telemetrytypes.FieldKeySelector{exactSelector("a")})
	require.NoError(t, err)
	assert.Equal(t, int64(6), base.calls.Load())
}

func TestCachedKeysDoNotCacheErrors(t *testing.T) {
	base := &countingMetadataStore{keys: []string{"a"}, err: errors.NewInternalf(errors.CodeInternal, "unavailable")}
	store := newCachedMetadataStore(base, time.Minute)
	orgID := valuer.GenerateUUID()
	selectors := []*telemetrytypes.FieldKeySelector{exactSelector("a")}

	_, _, err := store.GetKeysMulti(context.Background(), orgID, selectors)
	require.Error(t, err)

	base.err = nil
	keys, _, err := store.GetKeysMulti(context.Background(), orgID, selectors)
	require.NoError(t, err)
	assert.Len(t, keys, 1)
}

func TestCachedKeysFetchOnceForConcurrentCallers(t *testing.T) {
	base := &countingMetadataStore{keys: []string{"a"}}
	store := newCachedMetadataStore(base, time.Minute)
	orgID := valuer.GenerateUUID()

	canceled, cancel := context.WithCancel(context.Background())
	cancel()

	var wg sync.WaitGroup
	for range 20 {
		wg.Go(func() {
			keys, _, err := store.GetKeysMulti(canceled, orgID, []*telemetrytypes.FieldKeySelector{exactSelector("a")})
			assert.NoError(t, err)
			assert.Len(t, keys["a"], 1)
		})
	}
	wg.Wait()
	assert.Equal(t, int64(1), base.calls.Load())
}

func TestCachedTemporalityKey(t *testing.T) {
	base := &countingMetadataStore{}
	store := newCachedMetadataStore(base, time.Minute)
	orgID := valuer.GenerateUUID()
	hour := uint64(time.Hour.Milliseconds())
	start, end := 1000*hour, 1001*hour

	lookups := []struct {
		name          string
		start, end    uint64
		metrics       []string
		expectedCalls int64
	}{
		{"First", start, end, []string{"a", "b"}, 1},
		{"OtherOrder", start, end, []string{"b", "a"}, 1},
		{"RefreshSecondsLater", start + 30_000, end + 30_000, []string{"a", "b"}, 1},
		{"OtherMetric", start, end, []string{"a"}, 2},
		{"OtherStart", start - hour, end, []string{"a", "b"}, 3},
		{"LaterEnd", start, end + hour, []string{"a", "b"}, 4},
	}
	for _, lookup := range lookups {
		temporalities, types, _, err := store.FetchTemporalityAndTypeMulti(context.Background(), orgID, lookup.start, lookup.end, lookup.metrics...)
		require.NoError(t, err)
		assert.Equal(t, lookup.expectedCalls, base.calls.Load(), lookup.name)
		assert.Equal(t, metrictypes.Delta, temporalities["a"], lookup.name)
		assert.Equal(t, metrictypes.SumType, types["a"], lookup.name)
	}
}
