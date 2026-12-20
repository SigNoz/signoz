package memorycache

import (
	"context"
	"encoding/json"
	"fmt"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/SigNoz/signoz/pkg/cache"
	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/factory/factorytest"
	"github.com/SigNoz/signoz/pkg/types/cachetypes"
	"github.com/SigNoz/signoz/pkg/valuer"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

type CloneableA struct {
	Key    string
	Value  int
	Expiry time.Duration
}

func (cloneable *CloneableA) Clone() cachetypes.Cacheable {
	return &CloneableA{
		Key:    cloneable.Key,
		Value:  cloneable.Value,
		Expiry: cloneable.Expiry,
	}
}

func (cloneable *CloneableA) Cost() int64 {
	return int64(len(cloneable.Key)) + 16
}

func (cloneable *CloneableA) MarshalBinary() ([]byte, error) {
	return json.Marshal(cloneable)
}

func (cloneable *CloneableA) UnmarshalBinary(data []byte) error {
	return json.Unmarshal(data, cloneable)
}

type CacheableB struct {
	Key    string
	Value  int
	Expiry time.Duration
}

func (cacheable *CacheableB) MarshalBinary() ([]byte, error) {
	return json.Marshal(cacheable)
}

func (cacheable *CacheableB) UnmarshalBinary(data []byte) error {
	return json.Unmarshal(data, cacheable)
}

func TestCloneableSetWithNilPointer(t *testing.T) {
	cache, err := New(context.Background(), factorytest.NewSettings(), cache.Config{Provider: "memory", Memory: cache.Memory{
		NumCounters: 10 * 1000,
		MaxCost:     1 << 26,
	}})
	require.NoError(t, err)

	var cloneable *CloneableA
	assert.Error(t, cache.Set(context.Background(), valuer.GenerateUUID(), "key", cloneable, 10*time.Second))
}

func TestCacheableSetWithNilPointer(t *testing.T) {
	cache, err := New(context.Background(), factorytest.NewSettings(), cache.Config{Provider: "memory", Memory: cache.Memory{
		NumCounters: 10 * 1000,
		MaxCost:     1 << 26,
	}})
	require.NoError(t, err)

	var cacheable *CacheableB
	assert.Error(t, cache.Set(context.Background(), valuer.GenerateUUID(), "key", cacheable, 10*time.Second))
}

func TestCloneableSetGet(t *testing.T) {
	cache, err := New(context.Background(), factorytest.NewSettings(), cache.Config{Provider: "memory", Memory: cache.Memory{
		NumCounters: 10 * 1000,
		MaxCost:     1 << 26,
	}})
	require.NoError(t, err)

	orgID := valuer.GenerateUUID()
	cloneable := &CloneableA{
		Key:    "some-random-key",
		Value:  1,
		Expiry: time.Microsecond,
	}

	assert.NoError(t, cache.Set(context.Background(), orgID, "key", cloneable, 10*time.Second))

	provider := cache.(*provider)
	insideCache, found := provider.cc.Get(strings.Join([]string{orgID.StringValue(), "key"}, "::"))
	assert.True(t, found)
	assert.IsType(t, &CloneableA{}, insideCache)

	cached := new(CloneableA)
	assert.NoError(t, cache.Get(context.Background(), orgID, "key", cached))

	assert.Equal(t, cloneable, cached)
	// confirm that the cached cloneable is a different pointer
	assert.NotSame(t, cloneable, cached)
}

func TestCacheableSetGet(t *testing.T) {
	cache, err := New(context.Background(), factorytest.NewSettings(), cache.Config{Provider: "memory", Memory: cache.Memory{
		NumCounters: 10 * 1000,
		MaxCost:     1 << 26,
	}})
	require.NoError(t, err)

	orgID := valuer.GenerateUUID()
	cacheable := &CacheableB{
		Key:    "some-random-key",
		Value:  1,
		Expiry: time.Microsecond,
	}

	assert.NoError(t, cache.Set(context.Background(), orgID, "key", cacheable, 10*time.Second))

	provider := cache.(*provider)
	insideCache, found := provider.cc.Get(strings.Join([]string{orgID.StringValue(), "key"}, "::"))
	assert.True(t, found)
	assert.IsType(t, []byte{}, insideCache)
	assert.Equal(t, "{\"Key\":\"some-random-key\",\"Value\":1,\"Expiry\":1000}", string(insideCache.([]byte)))

	cached := new(CacheableB)
	assert.NoError(t, cache.Get(context.Background(), orgID, "key", cached))

	assert.Equal(t, cacheable, cached)
	assert.NotSame(t, cacheable, cached)
}

func TestGetWithNilPointer(t *testing.T) {
	cache, err := New(context.Background(), factorytest.NewSettings(), cache.Config{Provider: "memory", Memory: cache.Memory{
		NumCounters: 10 * 1000,
		MaxCost:     1 << 26,
	}})
	require.NoError(t, err)

	var cloneable *CloneableA
	assert.Error(t, cache.Get(context.Background(), valuer.GenerateUUID(), "key", cloneable))
}

func TestSetGetWithDifferentTypes(t *testing.T) {
	cache, err := New(context.Background(), factorytest.NewSettings(), cache.Config{Provider: "memory", Memory: cache.Memory{
		NumCounters: 10 * 1000,
		MaxCost:     1 << 26,
	}})
	require.NoError(t, err)

	orgID := valuer.GenerateUUID()

	cloneable := &CloneableA{
		Key:    "some-random-key",
		Value:  1,
		Expiry: time.Microsecond,
	}
	assert.NoError(t, cache.Set(context.Background(), orgID, "key", cloneable, 10*time.Second))

	cachedCacheable := new(CacheableB)
	err = cache.Get(context.Background(), orgID, "key", cachedCacheable)
	assert.Error(t, err)
}

// LargeCloneable reports a large byte cost so we can test ristretto eviction
// without allocating the full payload in memory.
type LargeCloneable struct {
	Key      string
	CostHint int64
}

func (c *LargeCloneable) Clone() cachetypes.Cacheable {
	return &LargeCloneable{Key: c.Key, CostHint: c.CostHint}
}

func (c *LargeCloneable) Cost() int64 { return c.CostHint }

func (c *LargeCloneable) MarshalBinary() ([]byte, error) { return json.Marshal(c) }

func (c *LargeCloneable) UnmarshalBinary(data []byte) error { return json.Unmarshal(data, c) }

func TestCloneableExceedingMaxCostIsRejected(t *testing.T) {
	const maxCost int64 = 1 << 20  // 1 MiB
	const oversize int64 = 2 << 20 // 2 MiB, larger than the entire cache

	c, err := New(context.Background(), factorytest.NewSettings(), cache.Config{Provider: "memory", Memory: cache.Memory{
		NumCounters: 10 * 1000,
		MaxCost:     maxCost,
	}})
	require.NoError(t, err)

	orgID := valuer.GenerateUUID()
	const key = "oversize-key"
	assert.NoError(t, c.Set(context.Background(), orgID, key,
		&LargeCloneable{Key: key, CostHint: oversize}, time.Minute))

	// Ristretto rejects any entry with cost > MaxCost (policy.go:100). Probe
	// ristretto directly to confirm no admission, instead of relying on metrics.
	cc := c.(*provider).cc
	_, ok := cc.Get(strings.Join([]string{orgID.StringValue(), key}, "::"))
	assert.False(t, ok, "entry with Cost() > MaxCost must be rejected")
}

func TestCloneableConcurrentSetGet(t *testing.T) {
	cache, err := New(context.Background(), factorytest.NewSettings(), cache.Config{Provider: "memory", Memory: cache.Memory{
		NumCounters: 10 * 1000,
		MaxCost:     1 << 26,
	}})
	require.NoError(t, err)

	orgID := valuer.GenerateUUID()
	numGoroutines := 100
	done := make(chan bool, numGoroutines*2)
	cloneables := make([]*CloneableA, numGoroutines)
	mu := sync.Mutex{}

	for i := 0; i < numGoroutines; i++ {
		go func(id int) {
			cloneable := &CloneableA{
				Key:    fmt.Sprintf("key-%d", id),
				Value:  id,
				Expiry: 50 * time.Second,
			}
			err := cache.Set(context.Background(), orgID, fmt.Sprintf("key-%d", id), cloneable, 10*time.Second)
			assert.NoError(t, err)
			mu.Lock()
			cloneables[id] = cloneable
			mu.Unlock()
			done <- true
		}(i)
	}

	for i := 0; i < numGoroutines; i++ {
		go func(id int) {
			cachedCloneable := new(CloneableA)
			err := cache.Get(context.Background(), orgID, fmt.Sprintf("key-%d", id), cachedCloneable)
			// Some keys might not exist due to concurrent access, which is expected
			_ = err
			done <- true
		}(i)
	}

	for i := 0; i < numGoroutines*2; i++ {
		<-done
	}

	for i := 0; i < numGoroutines; i++ {
		cachedCloneable := new(CloneableA)
		assert.NoError(t, cache.Get(context.Background(), orgID, fmt.Sprintf("key-%d", i), cachedCloneable))
		assert.Equal(t, fmt.Sprintf("key-%d", i), cachedCloneable.Key)
		assert.Equal(t, i, cachedCloneable.Value)
		// confirm that the cached cacheable is a different pointer
		assert.NotSame(t, cachedCloneable, cloneables[i])
	}
}

func TestGetMany(t *testing.T) {
	cache, err := New(context.Background(), factorytest.NewSettings(), cache.Config{Provider: "memory", Memory: cache.Memory{
		NumCounters: 10 * 1000,
		MaxCost:     1 << 26,
	}})
	require.NoError(t, err)

	orgID := valuer.GenerateUUID()
	require.NoError(t, cache.Set(context.Background(), orgID, "first", &CloneableA{Key: "first", Value: 1}, 10*time.Second))
	require.NoError(t, cache.Set(context.Background(), orgID, "third", &CloneableA{Key: "third", Value: 3}, 10*time.Second))

	// bytes that are not JSON cannot be read into a CloneableA
	memory := cache.(*provider)
	memory.cc.SetWithTTL(strings.Join([]string{orgID.StringValue(), "fourth"}, "::"), []byte("not json"), 1, 10*time.Second)
	memory.cc.Wait()

	dests := []cachetypes.Cacheable{new(CloneableA), new(CloneableA), new(CloneableA), new(CloneableA)}
	err = cache.GetMany(context.Background(), orgID, []string{"first", "second", "third", "fourth"}, dests)

	// the unreadable key is reported and nilled, the readable ones are still served
	assert.Error(t, err)
	assert.Equal(t, []cachetypes.Cacheable{&CloneableA{Key: "first", Value: 1}, nil, &CloneableA{Key: "third", Value: 3}, nil}, dests)
}

func TestGetAndDeleteCloneable(t *testing.T) {
	cache, err := New(context.Background(), factorytest.NewSettings(), cache.Config{Provider: "memory", Memory: cache.Memory{
		NumCounters: 10 * 1000,
		MaxCost:     1 << 26,
	}})
	require.NoError(t, err)

	orgID := valuer.GenerateUUID()
	cloneable := &CloneableA{Key: "some-random-key", Value: 1, Expiry: time.Microsecond}
	require.NoError(t, cache.Set(context.Background(), orgID, "key", cloneable, 10*time.Second))

	cached := new(CloneableA)
	require.NoError(t, cache.GetAndDelete(context.Background(), orgID, "key", cached))
	assert.Equal(t, cloneable, cached)
	assert.NotSame(t, cloneable, cached)

	err = cache.Get(context.Background(), orgID, "key", new(CloneableA))
	assert.True(t, errors.Ast(err, errors.TypeNotFound), "expected not-found after GetAndDelete, got %v", err)
}

func TestGetAndDeleteCacheable(t *testing.T) {
	cache, err := New(context.Background(), factorytest.NewSettings(), cache.Config{Provider: "memory", Memory: cache.Memory{
		NumCounters: 10 * 1000,
		MaxCost:     1 << 26,
	}})
	require.NoError(t, err)

	orgID := valuer.GenerateUUID()
	cacheable := &CacheableB{Key: "some-random-key", Value: 1, Expiry: time.Microsecond}
	require.NoError(t, cache.Set(context.Background(), orgID, "key", cacheable, 10*time.Second))

	cached := new(CacheableB)
	require.NoError(t, cache.GetAndDelete(context.Background(), orgID, "key", cached))
	assert.Equal(t, cacheable, cached)
	assert.NotSame(t, cacheable, cached)

	err = cache.Get(context.Background(), orgID, "key", new(CacheableB))
	assert.True(t, errors.Ast(err, errors.TypeNotFound), "expected not-found after GetAndDelete, got %v", err)
}

func TestGetAndDeleteMiss(t *testing.T) {
	cache, err := New(context.Background(), factorytest.NewSettings(), cache.Config{Provider: "memory", Memory: cache.Memory{
		NumCounters: 10 * 1000,
		MaxCost:     1 << 26,
	}})
	require.NoError(t, err)

	err = cache.GetAndDelete(context.Background(), valuer.GenerateUUID(), "missing", new(CloneableA))
	require.Error(t, err)
	assert.True(t, errors.Ast(err, errors.TypeNotFound), "expected not-found, got %v", err)
}

func TestGetAndDeleteDecodeErrorRemovesKey(t *testing.T) {
	cache, err := New(context.Background(), factorytest.NewSettings(), cache.Config{Provider: "memory", Memory: cache.Memory{
		NumCounters: 10 * 1000,
		MaxCost:     1 << 26,
	}})
	require.NoError(t, err)

	orgID := valuer.GenerateUUID()
	memory := cache.(*provider)
	key := strings.Join([]string{orgID.StringValue(), "key"}, "::")
	require.True(t, memory.cc.SetWithTTL(key, []byte("not json"), 1, 10*time.Second))
	memory.cc.Wait()

	assert.Error(t, cache.GetAndDelete(context.Background(), orgID, "key", new(CacheableB)))
	err = cache.Get(context.Background(), orgID, "key", new(CacheableB))
	assert.True(t, errors.Ast(err, errors.TypeNotFound), "expected key to stay removed after decode error, got %v", err)
}

func TestGetAndDeleteConcurrentSingleWinner(t *testing.T) {
	cache, err := New(context.Background(), factorytest.NewSettings(), cache.Config{Provider: "memory", Memory: cache.Memory{
		NumCounters: 10 * 1000,
		MaxCost:     1 << 26,
	}})
	require.NoError(t, err)

	orgID := valuer.GenerateUUID()
	cloneable := &CloneableA{Key: "some-random-key", Value: 1, Expiry: time.Microsecond}
	require.NoError(t, cache.Set(context.Background(), orgID, "key", cloneable, 10*time.Second))

	const goroutines = 100
	start := make(chan struct{})
	errs := make(chan error, goroutines)
	var wg sync.WaitGroup
	for i := 0; i < goroutines; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			<-start
			errs <- cache.GetAndDelete(context.Background(), orgID, "key", new(CloneableA))
		}()
	}

	close(start)
	wg.Wait()
	close(errs)

	hits := 0
	misses := 0
	for err := range errs {
		switch {
		case err == nil:
			hits++
		case errors.Ast(err, errors.TypeNotFound):
			misses++
		default:
			assert.NoError(t, err)
		}
	}
	assert.Equal(t, 1, hits, "exactly one caller must read the value")
	assert.Equal(t, goroutines-1, misses, "every other caller must miss")
}

func TestGetAndDeleteConcurrentSet(t *testing.T) {
	cache, err := New(context.Background(), factorytest.NewSettings(), cache.Config{Provider: "memory", Memory: cache.Memory{
		NumCounters: 10 * 1000,
		MaxCost:     1 << 26,
	}})
	require.NoError(t, err)

	orgID := valuer.GenerateUUID()
	const iterations = 1000
	for i := 0; i < iterations; i++ {
		initial := &CloneableA{Key: "initial", Value: i * 2}
		replacement := &CloneableA{Key: "replacement", Value: i*2 + 1}
		require.NoError(t, cache.Set(context.Background(), orgID, "key", initial, 10*time.Second))

		start := make(chan struct{})
		setErr := make(chan error, 1)
		getAndDeleteErr := make(chan error, 1)
		consumed := new(CloneableA)
		go func() {
			<-start
			setErr <- cache.Set(context.Background(), orgID, "key", replacement, 10*time.Second)
		}()
		go func() {
			<-start
			getAndDeleteErr <- cache.GetAndDelete(context.Background(), orgID, "key", consumed)
		}()
		close(start)
		require.NoError(t, <-setErr)
		require.NoError(t, <-getAndDeleteErr)

		remaining := new(CloneableA)
		err = cache.Get(context.Background(), orgID, "key", remaining)
		switch consumed.Value {
		case initial.Value:
			// GetAndDelete happened first, so the concurrent replacement must remain.
			require.NoError(t, err, "iteration %d lost the replacement", i)
			assert.Equal(t, replacement, remaining, "iteration %d", i)
		case replacement.Value:
			// Set happened first, so GetAndDelete must consume the replacement.
			assert.True(t, errors.Ast(err, errors.TypeNotFound), "iteration %d left %v after consuming the replacement: %v", i, remaining, err)
		default:
			t.Fatalf("iteration %d consumed unexpected value %v", i, consumed)
		}
	}
}

func TestGetAndDeleteNilPointerKeepsKey(t *testing.T) {
	cache, err := New(context.Background(), factorytest.NewSettings(), cache.Config{Provider: "memory", Memory: cache.Memory{
		NumCounters: 10 * 1000,
		MaxCost:     1 << 26,
	}})
	require.NoError(t, err)

	orgID := valuer.GenerateUUID()
	cloneable := &CloneableA{Key: "some-random-key", Value: 1}
	require.NoError(t, cache.Set(context.Background(), orgID, "key", cloneable, 10*time.Second))

	var dest *CloneableA
	err = cache.GetAndDelete(context.Background(), orgID, "key", dest)
	assert.True(t, errors.Ast(err, errors.TypeInvalidInput), "expected invalid-input, got %v", err)
	assert.NoError(t, cache.Get(context.Background(), orgID, "key", new(CloneableA)))
}

func TestGetAndDeleteIsPerOrganization(t *testing.T) {
	cache, err := New(context.Background(), factorytest.NewSettings(), cache.Config{Provider: "memory", Memory: cache.Memory{
		NumCounters: 10 * 1000,
		MaxCost:     1 << 26,
	}})
	require.NoError(t, err)

	orgID := valuer.GenerateUUID()
	otherOrgID := valuer.GenerateUUID()
	cloneable := &CloneableA{Key: "some-random-key", Value: 1}
	require.NoError(t, cache.Set(context.Background(), orgID, "key", cloneable, 10*time.Second))

	err = cache.GetAndDelete(context.Background(), otherOrgID, "key", new(CloneableA))
	assert.True(t, errors.Ast(err, errors.TypeNotFound), "expected miss for another organization, got %v", err)

	cached := new(CloneableA)
	assert.NoError(t, cache.Get(context.Background(), orgID, "key", cached))
	assert.Equal(t, cloneable, cached)
}
