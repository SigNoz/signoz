package implorganization

import (
	"context"

	"github.com/SigNoz/signoz/pkg/alertmanager"
	"github.com/SigNoz/signoz/pkg/modules/dashboard"
	"github.com/SigNoz/signoz/pkg/modules/notificationtemplate"
	"github.com/SigNoz/signoz/pkg/modules/organization"
	"github.com/SigNoz/signoz/pkg/modules/quickfilter"
	"github.com/SigNoz/signoz/pkg/modules/spanmapper"
	"github.com/SigNoz/signoz/pkg/types"
	"github.com/SigNoz/signoz/pkg/valuer"
)

type setter struct {
	store                types.OrganizationStore
	alertmanager         alertmanager.Alertmanager
	quickfilter          quickfilter.Module
	dashboard            dashboard.Module
	spanMapper           spanmapper.Module
	notificationTemplate notificationtemplate.Module
}

func NewSetter(store types.OrganizationStore, alertmanager alertmanager.Alertmanager, quickfilter quickfilter.Module, dashboard dashboard.Module, spanMapper spanmapper.Module, notificationTemplate notificationtemplate.Module) organization.Setter {
	return &setter{store: store, alertmanager: alertmanager, quickfilter: quickfilter, dashboard: dashboard, spanMapper: spanMapper, notificationTemplate: notificationTemplate}
}

func (module *setter) Create(ctx context.Context, organization *types.Organization, createManagedRoles func(context.Context, valuer.UUID) error) error {
	if err := module.store.Create(ctx, organization); err != nil {
		return err
	}

	if err := module.alertmanager.SetDefaultConfig(ctx, organization.ID.StringValue()); err != nil {
		return err
	}

	if err := module.quickfilter.SetDefaultConfig(ctx, organization.ID); err != nil {
		return err
	}

	if err := createManagedRoles(ctx, organization.ID); err != nil {
		return err
	}

	if err := module.dashboard.ReconcileSystemDashboards(ctx, organization.ID); err != nil {
		return err
	}

	if err := module.spanMapper.ReconcileSystemGroups(ctx, organization.ID); err != nil {
		return err
	}

	if err := module.notificationTemplate.CreateManagedTemplates(ctx, organization.ID); err != nil {
		return err
	}

	return nil
}

func (module *setter) Update(ctx context.Context, updatedOrganization *types.Organization) error {
	return module.store.Update(ctx, updatedOrganization)
}
