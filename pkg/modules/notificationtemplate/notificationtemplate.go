package notificationtemplate

import (
	"context"
	"net/http"

	"github.com/SigNoz/signoz/pkg/types/notificationtemplatetypes"
	"github.com/SigNoz/signoz/pkg/types/ruletypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

type Module interface {
	List(ctx context.Context, orgID valuer.UUID, alertType ruletypes.AlertType) ([]*notificationtemplatetypes.NotificationTemplate, error)
	Get(ctx context.Context, orgID, id valuer.UUID) (*notificationtemplatetypes.NotificationTemplate, error)
	Create(ctx context.Context, orgID valuer.UUID, createdBy string, postable *notificationtemplatetypes.PostableNotificationTemplate) (*notificationtemplatetypes.NotificationTemplate, error)
	Update(ctx context.Context, orgID, id valuer.UUID, updatedBy string, updatable *notificationtemplatetypes.UpdatableNotificationTemplate) (*notificationtemplatetypes.NotificationTemplate, error)
	Delete(ctx context.Context, orgID, id valuer.UUID) error

	// CreateManagedTemplates seeds a new org's managed templates. Orgs that
	// existed before notification templates are seeded by a migration.
	CreateManagedTemplates(ctx context.Context, orgID valuer.UUID) error
}

type Handler interface {
	List(rw http.ResponseWriter, r *http.Request)
	Get(rw http.ResponseWriter, r *http.Request)
	Create(rw http.ResponseWriter, r *http.Request)
	Update(rw http.ResponseWriter, r *http.Request)
	Delete(rw http.ResponseWriter, r *http.Request)
}
