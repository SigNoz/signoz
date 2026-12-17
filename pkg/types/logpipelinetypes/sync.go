package logpipelinetypes

import (
	"github.com/SigNoz/signoz/pkg/valuer"
)

var (
	SyncStateApplied = SyncState{valuer.NewString("applied")}
	SyncStatePending = SyncState{valuer.NewString("pending")}
	SyncStateFailed  = SyncState{valuer.NewString("failed")}
)

type SyncState struct {
	valuer.String
}

type SyncSummary struct {
	State SyncState `json:"state" required:"true" description:"applied when every connected collector runs the saved pipelines, pending when some have yet to get them, failed when a collector rejected them."`
	Error string    `json:"error" required:"true" description:"The error the collector reported. Empty unless state is failed."`
}

func (SyncState) Enum() []any {
	return []any{
		SyncStateApplied,
		SyncStatePending,
		SyncStateFailed,
	}
}

// NewSyncSummary reports enabled pipelines as pending, since nothing sends them
// to collectors yet.
func NewSyncSummary(pipelines []*LogPipeline) SyncSummary {
	for _, pipeline := range pipelines {
		if pipeline.State == StateEnabled {
			return SyncSummary{State: SyncStatePending}
		}
	}

	return SyncSummary{State: SyncStateApplied}
}
