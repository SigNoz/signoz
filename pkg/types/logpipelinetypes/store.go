package logpipelinetypes

import (
	"context"
	"time"

	"github.com/SigNoz/signoz/pkg/valuer"
)

type Store interface {
	RunInTx(ctx context.Context, cb func(ctx context.Context) error) error

	Create(ctx context.Context, pipeline *LogPipeline) error

	// Append creates the pipeline after the last one and sets its position.
	Append(ctx context.Context, pipeline *LogPipeline) error

	Get(ctx context.Context, orgID valuer.UUID, id valuer.UUID) (*LogPipeline, error)

	// List returns every pipeline in order.
	List(ctx context.Context, orgID valuer.UUID) ([]*LogPipeline, error)

	// ListPage returns the page of pipelines that match params.Query, in order, and how many match in all.
	ListPage(ctx context.Context, orgID valuer.UUID, params *ListLogPipelinesParams) ([]*LogPipeline, int64, error)

	// Update writes columns, updated_at and updated_by only if the stored updatedAt
	// is still previousUpdatedAt, then reads the whole row back into pipeline.
	Update(ctx context.Context, pipeline *LogPipeline, previousUpdatedAt time.Time, columns ...string) error

	UpdatePosition(ctx context.Context, pipeline *LogPipeline) error

	// Delete returns the position the pipeline had.
	Delete(ctx context.Context, orgID valuer.UUID, id valuer.UUID) (int, error)

	// ShiftPositions adds delta to the positions that are at least from.
	ShiftPositions(ctx context.Context, orgID valuer.UUID, from int, delta int) error
}
