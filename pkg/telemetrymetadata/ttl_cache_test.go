package telemetrymetadata

import (
	"context"
	"testing"
	"testing/synctest"
	"time"

	"github.com/stretchr/testify/assert"
)

func TestTTLCachePurge_DropsFetchInFlight(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		cache := newTTLCache[string]()
		stored := "before"
		get := func() string {
			value, err := cache.get(context.Background(), "key", func(context.Context) (string, time.Duration, error) {
				value := stored
				time.Sleep(time.Second)
				return value, time.Minute, nil
			})
			assert.NoError(t, err)
			return value
		}

		go get()
		synctest.Wait()
		stored = "after"
		cache.purge()

		assert.Equal(t, "after", get())
		time.Sleep(time.Second)
		assert.Equal(t, "after", get())
	})
}
