package logpipeline

import (
	"context"
	"net/http"
	"time"

	"github.com/SigNoz/signoz/pkg/statsreporter"
	"github.com/SigNoz/signoz/pkg/types/logpipelinetypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

type Module interface {
	statsreporter.StatsCollector

	List(ctx context.Context, orgID valuer.UUID, params *logpipelinetypes.ListLogPipelinesParams) (*logpipelinetypes.GettableLogPipelines, error)

	Get(ctx context.Context, orgID valuer.UUID, id valuer.UUID) (*logpipelinetypes.GettableLogPipeline, error)

	// Create always creates the pipeline as disabled.
	Create(ctx context.Context, orgID valuer.UUID, createdBy string, postable *logpipelinetypes.PostableLogPipeline) (*logpipelinetypes.GettableLogPipeline, error)

	// Update fails with already exists if the pipeline changed after updatable.UpdatedAt.
	Update(ctx context.Context, orgID valuer.UUID, id valuer.UUID, updatedBy string, updatable *logpipelinetypes.UpdatableLogPipeline) (*logpipelinetypes.GettableLogPipeline, error)

	// Patch fails with already exists if the pipeline changed after patchable.UpdatedAt.
	Patch(ctx context.Context, orgID valuer.UUID, id valuer.UUID, updatedBy string, patchable *logpipelinetypes.PatchableLogPipeline) (*logpipelinetypes.GettableLogPipeline, error)

	// Delete moves the pipeline to the deleted state. It fails with already exists if the pipeline changed after updatedAt.
	Delete(ctx context.Context, orgID valuer.UUID, id valuer.UUID, deletedBy string, updatedAt time.Time) error

	// UpdateOrder fails with already exists if the order no longer matches updatable.OrderHash.
	UpdateOrder(ctx context.Context, orgID valuer.UUID, updatedBy string, updatable *logpipelinetypes.UpdatableLogPipelineOrder) error
}

type Handler interface {
	List(rw http.ResponseWriter, req *http.Request)

	Get(rw http.ResponseWriter, req *http.Request)

	Create(rw http.ResponseWriter, req *http.Request)

	Update(rw http.ResponseWriter, req *http.Request)

	Patch(rw http.ResponseWriter, req *http.Request)

	Delete(rw http.ResponseWriter, req *http.Request)

	UpdateOrder(rw http.ResponseWriter, req *http.Request)
}
