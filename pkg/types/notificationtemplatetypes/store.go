package notificationtemplatetypes

import (
	"context"

	"github.com/SigNoz/signoz/pkg/types/ruletypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

type Store interface {
	List(ctx context.Context, orgID valuer.UUID, alertType ruletypes.AlertType) ([]*NotificationTemplate, error)
	Get(ctx context.Context, orgID, id valuer.UUID) (*NotificationTemplate, error)
	Create(ctx context.Context, template *NotificationTemplate) error
	Update(ctx context.Context, template *NotificationTemplate) error
	Delete(ctx context.Context, orgID, id valuer.UUID) error
	ClearDefault(ctx context.Context, orgID valuer.UUID, alertType ruletypes.AlertType) error
	SetManagedAsDefault(ctx context.Context, orgID valuer.UUID, alertType ruletypes.AlertType, name string) error
	RunInTx(ctx context.Context, cb func(ctx context.Context) error) error
}
