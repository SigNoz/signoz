package snippertypes

import (
	"context"
	"time"

	"github.com/SigNoz/signoz/pkg/valuer"
)

type Store interface {
	Create(ctx context.Context, snip *Snip) error
	GetByID(ctx context.Context, orgID valuer.UUID, id valuer.UUID) (*Snip, error)
	GetByContentHash(ctx context.Context, orgID valuer.UUID, contentHash string) (*Snip, error)
	Update(ctx context.Context, orgID valuer.UUID, snip *Snip) error
	ListExpiredIDs(ctx context.Context, orgID valuer.UUID, source Source, lastSeenBefore time.Time, limit int) ([]valuer.UUID, error)
	DeleteMany(ctx context.Context, orgID valuer.UUID, ids []valuer.UUID) error
}
