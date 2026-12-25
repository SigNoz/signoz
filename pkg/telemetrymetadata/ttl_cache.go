package telemetrymetadata

import (
	"context"
	"strconv"
	"sync/atomic"
	"time"

	lru "github.com/hashicorp/golang-lru/v2"
	"golang.org/x/sync/singleflight"
)

const (
	ttlCacheSize = 1024
	// ttlCacheFetchTimeout bounds a fetch, which outlives the caller that started it.
	ttlCacheFetchTimeout = 30 * time.Second
)

type ttlCacheEntry[V any] struct {
	value     V
	expiresAt time.Time
}

// ttlCache shares each fetched value between callers, so a value must be copied
// before it is changed.
type ttlCache[V any] struct {
	entries *lru.Cache[string, ttlCacheEntry[V]]
	fetches singleflight.Group
	// purges keeps a fetch started before a purge from being shared or cached after it.
	purges atomic.Uint64
	now    func() time.Time
}

func newTTLCache[V any]() *ttlCache[V] {
	// New only fails on a size that is not positive
	entries, _ := lru.New[string, ttlCacheEntry[V]](ttlCacheSize)
	return &ttlCache[V]{entries: entries, now: time.Now}
}

// get returns the cached value of key, or fetches it. fetch also returns how long
// its value may be cached; zero does not cache it. Concurrent fetches of one key
// run once.
func (c *ttlCache[V]) get(ctx context.Context, key string, fetch func(context.Context) (V, time.Duration, error)) (V, error) {
	if entry, ok := c.entries.Get(key); ok && c.now().Before(entry.expiresAt) {
		return entry.value, nil
	}

	purges := c.purges.Load()
	value, err, _ := c.fetches.Do(strconv.FormatUint(purges, 10)+key, func() (any, error) {
		// one caller going away must not fail the others waiting on this fetch
		ctx, cancel := context.WithTimeout(context.WithoutCancel(ctx), ttlCacheFetchTimeout)
		defer cancel()

		value, ttl, err := fetch(ctx)
		if err != nil {
			return nil, err
		}
		if ttl > 0 && purges == c.purges.Load() {
			c.entries.Add(key, ttlCacheEntry[V]{value: value, expiresAt: c.now().Add(ttl)})
		}
		return value, nil
	})
	if err != nil {
		var zero V
		return zero, err
	}

	return value.(V), nil
}

func (c *ttlCache[V]) purge() {
	c.purges.Add(1)
	c.entries.Purge()
}
