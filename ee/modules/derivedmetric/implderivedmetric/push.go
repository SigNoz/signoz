package implderivedmetric

import (
	"context"
	"sync"
	"time"

	"github.com/SigNoz/signoz/pkg/query-service/agentConf"
	"github.com/SigNoz/signoz/pkg/types/derivedmetrictypes"
)

// pushScheduler pushes config to collectors once the creates and deletes
// waiting for a push go quiet, see derivedmetrictypes.NextPushAt. A push
// sends every org's latest version.
type pushScheduler struct {
	mutex       sync.Mutex
	firstChange time.Time
	lastPush    time.Time
	pushAt      time.Time
}

func (scheduler *pushScheduler) schedule() {
	scheduler.mutex.Lock()
	defer scheduler.mutex.Unlock()

	now := time.Now()
	if scheduler.firstChange.IsZero() {
		scheduler.firstChange = now
	}

	scheduler.pushAt = derivedmetrictypes.NextPushAt(now, scheduler.firstChange, scheduler.lastPush)
	time.AfterFunc(scheduler.pushAt.Sub(now), scheduler.push)
}

// push runs for every timer schedule starts; only the one due at pushAt
// pushes, so a burst of changes is one push.
func (scheduler *pushScheduler) push() {
	scheduler.mutex.Lock()
	if scheduler.firstChange.IsZero() || time.Now().Before(scheduler.pushAt) {
		scheduler.mutex.Unlock()
		return
	}

	scheduler.firstChange = time.Time{}
	scheduler.lastPush = time.Now()
	scheduler.mutex.Unlock()

	agentConf.NotifyConfigUpdate(context.Background())
}
