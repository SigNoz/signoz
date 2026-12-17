package logspipeline

import (
	"context"
	"net/http"
	"time"

	"github.com/SigNoz/signoz/pkg/statsreporter"
	"github.com/SigNoz/signoz/pkg/types/logspipelinetypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

type Module interface {
	statsreporter.StatsCollector

	List(ctx context.Context, orgID valuer.UUID, params *logspipelinetypes.ListPipelinesParams) (*logspipelinetypes.GettablePipelines, error)

	Get(ctx context.Context, orgID valuer.UUID, name string) (*logspipelinetypes.GettablePipeline, error)

	// Create always creates the pipeline as disabled.
	Create(ctx context.Context, orgID valuer.UUID, createdBy string, postable *logspipelinetypes.PostablePipeline) (*logspipelinetypes.GettablePipeline, error)

	// Update fails with already exists if the pipeline changed after updatable.UpdatedAt.
	Update(ctx context.Context, orgID valuer.UUID, name string, updatedBy string, updatable *logspipelinetypes.UpdatablePipeline) (*logspipelinetypes.GettablePipeline, error)

	// UpdateState fails with already exists if the pipeline changed after updatable.UpdatedAt.
	UpdateState(ctx context.Context, orgID valuer.UUID, name string, updatedBy string, updatable *logspipelinetypes.UpdatablePipelineState) (*logspipelinetypes.GettablePipeline, error)

	// Delete moves the pipeline to the deleted state. It fails with already exists if the pipeline changed after updatedAt.
	Delete(ctx context.Context, orgID valuer.UUID, name string, deletedBy string, updatedAt time.Time) error

	// UpdateOrder fails with already exists if the order no longer matches updatable.OrderHash.
	UpdateOrder(ctx context.Context, orgID valuer.UUID, updatedBy string, updatable *logspipelinetypes.UpdatablePipelineOrder) error
}

type Handler interface {
	List(rw http.ResponseWriter, req *http.Request)

	Get(rw http.ResponseWriter, req *http.Request)

	Create(rw http.ResponseWriter, req *http.Request)

	Update(rw http.ResponseWriter, req *http.Request)

	UpdateState(rw http.ResponseWriter, req *http.Request)

	Delete(rw http.ResponseWriter, req *http.Request)

	UpdateOrder(rw http.ResponseWriter, req *http.Request)
}
