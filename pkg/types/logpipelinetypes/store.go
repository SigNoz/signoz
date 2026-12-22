package logpipelinetypes

import (
	"context"
	"time"

	"github.com/SigNoz/signoz/pkg/valuer"
)

type Store interface {
	RunInTx(ctx context.Context, cb func(ctx context.Context) error) error

	// Create adds the pipeline after the last one and reads the stored row back into it.
	Create(ctx context.Context, pipeline *LogPipeline) error

	Get(ctx context.Context, orgID valuer.UUID, id valuer.UUID) (*LogPipeline, error)

	// ListByOrgID returns every pipeline in order.
	ListByOrgID(ctx context.Context, orgID valuer.UUID) ([]*LogPipeline, error)

	// List returns the page of pipelines that match params.Query, in order, and how many match in all.
	List(ctx context.Context, orgID valuer.UUID, params *ListLogPipelinesParams) ([]*LogPipeline, int64, error)

	// Update writes columns, updated_at and updated_by only if the stored updatedAt
	// is still previousUpdatedAt, then reads the whole row back into pipeline.
	Update(ctx context.Context, pipeline *LogPipeline, previousUpdatedAt time.Time, columns ...string) error

	// UpdatePositions applies the moves in one statement, and fails with
	// ErrCodeLogPipelineStale if any pipeline is no longer at its From position.
	UpdatePositions(ctx context.Context, orgID valuer.UUID, moves []*LogPipelineMove) error

	Delete(ctx context.Context, orgID valuer.UUID, id valuer.UUID) error
}
