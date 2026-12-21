package logspipeline

import (
	"context"
	"net/http"

	"github.com/SigNoz/signoz/pkg/statsreporter"
	"github.com/SigNoz/signoz/pkg/types/logpipelinetypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

type Module interface {
	statsreporter.StatsCollector

	ListV2(ctx context.Context, orgID valuer.UUID, params *logpipelinetypes.ListLogPipelinesParams) (*logpipelinetypes.GettableLogPipelines, error)

	GetV2(ctx context.Context, orgID valuer.UUID, id valuer.UUID) (*logpipelinetypes.GettableLogPipeline, error)

	// CreateV2 always creates the pipeline as disabled.
	CreateV2(ctx context.Context, orgID valuer.UUID, createdBy string, postable *logpipelinetypes.PostableLogPipeline) (*logpipelinetypes.GettableLogPipeline, error)

	// UpdateV2 fails with already exists if the pipeline changed after updatable.UpdatedAt.
	UpdateV2(ctx context.Context, orgID valuer.UUID, id valuer.UUID, updatedBy string, updatable *logpipelinetypes.UpdatableLogPipeline) (*logpipelinetypes.GettableLogPipeline, error)

	// PatchV2 fails with already exists if the pipeline changed after patchable.UpdatedAt.
	PatchV2(ctx context.Context, orgID valuer.UUID, id valuer.UUID, updatedBy string, patchable *logpipelinetypes.PatchableLogPipeline) (*logpipelinetypes.GettableLogPipeline, error)

	DeleteV2(ctx context.Context, orgID valuer.UUID, id valuer.UUID) error

	// UpdateOrderV2 fails with already exists if the order no longer matches updatable.OrderHash.
	UpdateOrderV2(ctx context.Context, orgID valuer.UUID, updatedBy string, updatable *logpipelinetypes.UpdatableLogPipelineOrder) error
}

type Handler interface {
	ListV2(rw http.ResponseWriter, req *http.Request)

	GetV2(rw http.ResponseWriter, req *http.Request)

	CreateV2(rw http.ResponseWriter, req *http.Request)

	UpdateV2(rw http.ResponseWriter, req *http.Request)

	PatchV2(rw http.ResponseWriter, req *http.Request)

	DeleteV2(rw http.ResponseWriter, req *http.Request)

	UpdateOrderV2(rw http.ResponseWriter, req *http.Request)
}
