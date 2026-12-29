package implnotificationtemplate

import (
	"context"
	"time"

	"github.com/SigNoz/signoz/pkg/modules/notificationtemplate"
	"github.com/SigNoz/signoz/pkg/types/notificationtemplatetypes"
	"github.com/SigNoz/signoz/pkg/types/ruletypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

type module struct {
	store notificationtemplatetypes.Store
}

func NewModule(store notificationtemplatetypes.Store) notificationtemplate.Module {
	return &module{store: store}
}

func (module *module) List(ctx context.Context, orgID valuer.UUID, alertType ruletypes.AlertType) ([]*notificationtemplatetypes.NotificationTemplate, error) {
	return module.store.List(ctx, orgID, alertType)
}

func (module *module) Get(ctx context.Context, orgID, id valuer.UUID) (*notificationtemplatetypes.NotificationTemplate, error) {
	return module.store.Get(ctx, orgID, id)
}

func (module *module) Create(ctx context.Context, orgID valuer.UUID, createdBy string, postable *notificationtemplatetypes.PostableNotificationTemplate) (*notificationtemplatetypes.NotificationTemplate, error) {
	template, err := notificationtemplatetypes.NewNotificationTemplate(orgID, postable, createdBy, time.Now())
	if err != nil {
		return nil, err
	}

	err = module.store.RunInTx(ctx, func(ctx context.Context) error {
		if template.IsDefault {
			if err := module.store.ClearDefault(ctx, orgID, template.AlertType); err != nil {
				return err
			}
		}
		return module.store.Create(ctx, template)
	})
	if err != nil {
		return nil, err
	}

	return template, nil
}

func (module *module) Update(ctx context.Context, orgID, id valuer.UUID, updatedBy string, updatable *notificationtemplatetypes.UpdatableNotificationTemplate) (*notificationtemplatetypes.NotificationTemplate, error) {
	var template *notificationtemplatetypes.NotificationTemplate
	err := module.store.RunInTx(ctx, func(ctx context.Context) error {
		var err error
		template, err = module.store.Get(ctx, orgID, id)
		if err != nil {
			return err
		}

		becomesDefault := updatable.IsDefault && !template.IsDefault
		if err := template.Update(updatable, updatedBy, time.Now()); err != nil {
			return err
		}

		if becomesDefault {
			if err := module.store.ClearDefault(ctx, orgID, template.AlertType); err != nil {
				return err
			}
		}
		return module.store.Update(ctx, template)
	})
	if err != nil {
		return nil, err
	}

	return template, nil
}

// Delete removes a custom template. When it was the default, the shipped
// managed default of its alert type becomes the default again.
func (module *module) Delete(ctx context.Context, orgID, id valuer.UUID) error {
	return module.store.RunInTx(ctx, func(ctx context.Context) error {
		template, err := module.store.Get(ctx, orgID, id)
		if err != nil {
			return err
		}

		if err := template.ErrIfManaged(); err != nil {
			return err
		}

		if err := module.store.Delete(ctx, orgID, id); err != nil {
			return err
		}

		if template.IsDefault {
			return module.store.SetManagedAsDefault(ctx, orgID, template.AlertType, notificationtemplatetypes.ManagedDefaultName(template.AlertType))
		}
		return nil
	})
}

func (module *module) CreateManagedTemplates(ctx context.Context, orgID valuer.UUID) error {
	return module.store.RunInTx(ctx, func(ctx context.Context) error {
		for _, template := range notificationtemplatetypes.NewManagedNotificationTemplates(orgID, time.Now()) {
			if err := module.store.Create(ctx, template); err != nil {
				return err
			}
		}
		return nil
	})
}
