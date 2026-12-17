package logpipelinetypes

import (
	"context"

	"github.com/SigNoz/signoz/pkg/valuer"
)

type Store interface {
	// RunInTx runs cb in a transaction that other RunInTx calls of the org wait for.
	RunInTx(ctx context.Context, orgID valuer.UUID, cb func(ctx context.Context) error) error

	Create(ctx context.Context, pipeline *LogPipeline) error

	Get(ctx context.Context, orgID valuer.UUID, id valuer.UUID) (*LogPipeline, error)

	// List returns the pipelines in order.
	List(ctx context.Context, orgID valuer.UUID) ([]*LogPipeline, error)

	Update(ctx context.Context, pipeline *LogPipeline) error

	Delete(ctx context.Context, orgID valuer.UUID, id valuer.UUID) error

	// ShiftPositions adds delta to the positions that are at least from.
	ShiftPositions(ctx context.Context, orgID valuer.UUID, from int, delta int) error
}
