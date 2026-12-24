package logpipelinetypes

import (
	"context"
	"time"

	"github.com/SigNoz/signoz/pkg/valuer"
)

type Store interface {
	RunInTx(ctx context.Context, cb func(ctx context.Context) error) error

	// ListByOrgID returns every pipeline of the org, in order.
	ListByOrgID(ctx context.Context, orgID valuer.UUID) ([]*LogPipeline, error)

	// Create adds the pipeline after the last one and reads the stored row back into it.
	Create(ctx context.Context, pipeline *LogPipeline) error

	Get(ctx context.Context, orgID valuer.UUID, id valuer.UUID) (*LogPipeline, error)

	// List returns the page of pipelines that match params.Query, in order, and how many match in all.
	List(ctx context.Context, orgID valuer.UUID, params *ListLogPipelinesParams) ([]*LogPipeline, int64, error)

	// Update writes columns, updated_at and updated_by only if the stored updatedAt
	// is still previousUpdatedAt, then reads the whole row back into pipeline.
	Update(ctx context.Context, pipeline *LogPipeline, previousUpdatedAt time.Time, columns ...string) error

	// UpdatePositionByOrgID moves the pipelines of the org into the given order, and fails
	// with ErrCodeLogPipelineStale if any of them was moved concurrently.
	UpdatePositionByOrgID(ctx context.Context, orgID valuer.UUID, updatable *UpdatableLogPipelinePosition) error

	Delete(ctx context.Context, orgID valuer.UUID, id valuer.UUID) error

	// CountV1 returns how many pipelines the latest v1 version has, and how many of them are enabled.
	CountV1(ctx context.Context, orgID valuer.UUID) (total int, enabled int, err error)
}
