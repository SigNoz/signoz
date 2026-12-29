package implnotificationtemplate

import (
	"context"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/sqlstore"
	"github.com/SigNoz/signoz/pkg/types/notificationtemplatetypes"
	"github.com/SigNoz/signoz/pkg/types/ruletypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

type store struct {
	sqlstore sqlstore.SQLStore
}

func NewStore(sqlstore sqlstore.SQLStore) notificationtemplatetypes.Store {
	return &store{sqlstore: sqlstore}
}

func (store *store) List(ctx context.Context, orgID valuer.UUID, alertType ruletypes.AlertType) ([]*notificationtemplatetypes.NotificationTemplate, error) {
	templates := make([]*notificationtemplatetypes.NotificationTemplate, 0)

	query := store.sqlstore.
		BunDBCtx(ctx).
		NewSelect().
		Model(&templates).
		Where("org_id = ?", orgID)

	if alertType != "" {
		query = query.Where("alert_type = ?", alertType)
	}

	err := query.
		Order("created_at ASC").
		Scan(ctx)
	if err != nil {
		return nil, err
	}

	return templates, nil
}

func (store *store) Get(ctx context.Context, orgID, id valuer.UUID) (*notificationtemplatetypes.NotificationTemplate, error) {
	template := new(notificationtemplatetypes.NotificationTemplate)

	err := store.sqlstore.
		BunDBCtx(ctx).
		NewSelect().
		Model(template).
		Where("org_id = ?", orgID).
		Where("id = ?", id).
		Scan(ctx)
	if err != nil {
		return nil, store.sqlstore.WrapNotFoundErrf(err, notificationtemplatetypes.ErrCodeNotificationTemplateNotFound, "notification template %s not found in the org", id)
	}

	return template, nil
}

func (store *store) Create(ctx context.Context, template *notificationtemplatetypes.NotificationTemplate) error {
	_, err := store.sqlstore.
		BunDBCtx(ctx).
		NewInsert().
		Model(template).
		Exec(ctx)

	return err
}

func (store *store) Update(ctx context.Context, template *notificationtemplatetypes.NotificationTemplate) error {
	res, err := store.sqlstore.
		BunDBCtx(ctx).
		NewUpdate().
		Model(template).
		Column("name", "description", "body", "is_default", "updated_at", "updated_by").
		Where("org_id = ?", template.OrgID).
		Where("id = ?", template.ID).
		Exec(ctx)
	if err != nil {
		return err
	}

	return errIfNoRowsAffected(res.RowsAffected())
}

func (store *store) Delete(ctx context.Context, orgID, id valuer.UUID) error {
	res, err := store.sqlstore.
		BunDBCtx(ctx).
		NewDelete().
		Model((*notificationtemplatetypes.NotificationTemplate)(nil)).
		Where("org_id = ?", orgID).
		Where("id = ?", id).
		Exec(ctx)
	if err != nil {
		return err
	}

	return errIfNoRowsAffected(res.RowsAffected())
}

func (store *store) ClearDefault(ctx context.Context, orgID valuer.UUID, alertType ruletypes.AlertType) error {
	_, err := store.sqlstore.
		BunDBCtx(ctx).
		NewUpdate().
		Model((*notificationtemplatetypes.NotificationTemplate)(nil)).
		Set("is_default = ?", false).
		Where("org_id = ?", orgID).
		Where("alert_type = ?", alertType).
		Where("is_default = ?", true).
		Exec(ctx)

	return err
}

func (store *store) SetManagedAsDefault(ctx context.Context, orgID valuer.UUID, alertType ruletypes.AlertType, name string) error {
	_, err := store.sqlstore.
		BunDBCtx(ctx).
		NewUpdate().
		Model((*notificationtemplatetypes.NotificationTemplate)(nil)).
		Set("is_default = ?", true).
		Where("org_id = ?", orgID).
		Where("alert_type = ?", alertType).
		Where("type = ?", notificationtemplatetypes.TemplateTypeManaged).
		Where("name = ?", name).
		Exec(ctx)

	return err
}

func (store *store) RunInTx(ctx context.Context, cb func(ctx context.Context) error) error {
	return store.sqlstore.RunInTxCtx(ctx, nil, cb)
}

func errIfNoRowsAffected(rowsAffected int64, err error) error {
	if err != nil {
		return err
	}
	if rowsAffected == 0 {
		return errors.Newf(errors.TypeNotFound, notificationtemplatetypes.ErrCodeNotificationTemplateNotFound, "notification template not found in the org")
	}

	return nil
}
