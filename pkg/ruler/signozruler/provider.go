package signozruler

import (
	"context"
	"time"

	"github.com/SigNoz/signoz/pkg/alertmanager"
	"github.com/SigNoz/signoz/pkg/alertmanager/alertmanagerstore/sqlalertmanagerstore"
	"github.com/SigNoz/signoz/pkg/cache"
	"github.com/SigNoz/signoz/pkg/factory"
	"github.com/SigNoz/signoz/pkg/modules/organization"
	"github.com/SigNoz/signoz/pkg/modules/rulestatehistory"
	"github.com/SigNoz/signoz/pkg/prometheus"
	"github.com/SigNoz/signoz/pkg/querier"
	"github.com/SigNoz/signoz/pkg/query-service/rules"
	"github.com/SigNoz/signoz/pkg/queryparser"
	"github.com/SigNoz/signoz/pkg/ruler"
	"github.com/SigNoz/signoz/pkg/ruler/rulestore/sqlrulestore"
	"github.com/SigNoz/signoz/pkg/sqlstore"
	"github.com/SigNoz/signoz/pkg/telemetrystore"
	"github.com/SigNoz/signoz/pkg/types/alertmanagertypes"
	"github.com/SigNoz/signoz/pkg/types/authtypes"
	"github.com/SigNoz/signoz/pkg/types/ruletypes"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

type provider struct {
	manager   *rules.Manager
	ruleStore ruletypes.RuleStore
	stopC     chan struct{}
	healthyC  chan struct{}
}

func NewFactory(
	cache cache.Cache,
	alertmanager alertmanager.Alertmanager,
	sqlstore sqlstore.SQLStore,
	telemetryStore telemetrystore.TelemetryStore,
	metadataStore telemetrytypes.MetadataStore,
	prometheus prometheus.Prometheus,
	orgGetter organization.Getter,
	ruleStateHistoryModule rulestatehistory.Module,
	querier querier.Querier,
	queryParser queryparser.QueryParser,
	prepareTaskFunc func(rules.PrepareTaskOptions) (rules.Task, error),
	prepareTestRuleFunc func(rules.PrepareTestRuleOptions) (int, error),
) factory.ProviderFactory[ruler.Ruler, ruler.Config] {
	return factory.NewProviderFactory(factory.MustNewName("signoz"), func(ctx context.Context, providerSettings factory.ProviderSettings, config ruler.Config) (ruler.Ruler, error) {
		ruleStore := sqlrulestore.NewRuleStore(sqlstore, queryParser, providerSettings)
		maintenanceStore := sqlalertmanagerstore.NewMaintenanceStore(sqlstore, providerSettings)

		managerOpts := &rules.ManagerOptions{
			TelemetryStore:         telemetryStore,
			MetadataStore:          metadataStore,
			Prometheus:             prometheus,
			Context:                context.Background(),
			Querier:                querier,
			Logger:                 providerSettings.Logger,
			Cache:                  cache,
			EvalDelay:              valuer.MustParseTextDuration(config.EvalDelay.String()),
			PrepareTaskFunc:        prepareTaskFunc,
			PrepareTestRuleFunc:    prepareTestRuleFunc,
			Alertmanager:           alertmanager,
			OrgGetter:              orgGetter,
			RuleStore:              ruleStore,
			MaintenanceStore:       maintenanceStore,
			SQLStore:               sqlstore,
			QueryParser:            queryParser,
			RuleStateHistoryModule: ruleStateHistoryModule,
		}

		manager, err := rules.NewManager(managerOpts)
		if err != nil {
			return nil, err
		}

		return &provider{manager: manager, ruleStore: ruleStore, stopC: make(chan struct{}), healthyC: make(chan struct{})}, nil
	})
}

func (provider *provider) Start(ctx context.Context) error {
	provider.manager.Start(ctx)
	close(provider.healthyC)
	<-provider.stopC
	return nil
}

func (provider *provider) Healthy() <-chan struct{} {
	return provider.healthyC
}

func (provider *provider) Stop(ctx context.Context) error {
	close(provider.stopC)
	provider.manager.Stop(ctx)
	return nil
}

func (provider *provider) Collect(ctx context.Context, orgID valuer.UUID) (map[string]any, error) {
	rules, err := provider.ruleStore.GetStoredRules(ctx, orgID.String())
	if err != nil {
		return nil, err
	}

	stats := ruletypes.NewStatsFromRules(rules)

	alertStats := provider.manager.AlertStats(ctx)
	stats["alert.firing.count"] = alertStats.FiringRules
	if !alertStats.LastFiredAt.IsZero() {
		stats["alert.last_fired.time"] = alertStats.LastFiredAt.UTC()
		stats["alert.last_fired.time_unix"] = alertStats.LastFiredAt.Unix()
	}

	return stats, nil
}

func (provider *provider) ListRuleStates(ctx context.Context) (*ruletypes.GettableRules, error) {
	return provider.manager.ListRuleStates(ctx)
}

func (provider *provider) ListRules(ctx context.Context, params *ruletypes.ListRulesParams) (*ruletypes.ListableRules, error) {
	return provider.manager.ListRules(ctx, params)
}

func (provider *provider) GetRule(ctx context.Context, id valuer.UUID) (*ruletypes.GettableRule, error) {
	return provider.manager.GetRule(ctx, id)
}

func (provider *provider) CreateRule(ctx context.Context, ruleStr string) (*ruletypes.GettableRule, error) {
	return provider.manager.CreateRule(ctx, ruleStr)
}

func (provider *provider) CloneRule(ctx context.Context, id valuer.UUID) (*ruletypes.GettableRule, error) {
	claims, err := authtypes.ClaimsFromContext(ctx)
	if err != nil {
		return nil, err
	}

	orgID, err := valuer.NewUUID(claims.OrgID)
	if err != nil {
		return nil, err
	}

	storedRule, err := provider.ruleStore.GetStoredRule(ctx, orgID, id)
	if err != nil {
		return nil, err
	}

	postableRule, err := storedRule.ToPostableRuleForCloning()
	if err != nil {
		return nil, err
	}

	return provider.manager.CreatePostableRule(ctx, postableRule)
}

func (provider *provider) EditRule(ctx context.Context, ruleStr string, id valuer.UUID) error {
	return provider.manager.EditRule(ctx, ruleStr, id)
}

func (provider *provider) DeleteRule(ctx context.Context, idStr string) error {
	return provider.manager.DeleteRule(ctx, idStr)
}

func (provider *provider) PatchRule(ctx context.Context, ruleStr string, id valuer.UUID) (*ruletypes.GettableRule, error) {
	return provider.manager.PatchRule(ctx, ruleStr, id)
}

func (provider *provider) TestNotification(ctx context.Context, orgID valuer.UUID, ruleStr string) (int, error) {
	return provider.manager.TestNotification(ctx, orgID, ruleStr)
}

func (provider *provider) ListDowntimeSchedules(ctx context.Context, orgID valuer.UUID, params alertmanagertypes.ListPlannedMaintenanceParams) ([]*alertmanagertypes.PlannedMaintenance, error) {
	schedules, err := provider.manager.MaintenanceStore().ListPlannedMaintenance(ctx, orgID.StringValue())
	if err != nil {
		return nil, err
	}

	if params.Active != nil {
		activeSchedules := make([]*alertmanagertypes.PlannedMaintenance, 0)
		for _, schedule := range schedules {
			now := time.Now().In(time.FixedZone(schedule.Schedule.Timezone, 0))
			if schedule.IsActive(now) == *params.Active {
				activeSchedules = append(activeSchedules, schedule)
			}
		}
		schedules = activeSchedules
	}

	if params.Recurring != nil {
		recurringSchedules := make([]*alertmanagertypes.PlannedMaintenance, 0)
		for _, schedule := range schedules {
			if schedule.IsRecurring() == *params.Recurring {
				recurringSchedules = append(recurringSchedules, schedule)
			}
		}
		schedules = recurringSchedules
	}

	return schedules, nil
}

func (provider *provider) GetDowntimeSchedule(ctx context.Context, orgID valuer.UUID, id valuer.UUID) (*alertmanagertypes.PlannedMaintenance, error) {
	return provider.manager.MaintenanceStore().GetPlannedMaintenanceByID(ctx, orgID.StringValue(), id)
}

func (provider *provider) CreateDowntimeSchedule(ctx context.Context, schedule *alertmanagertypes.PostablePlannedMaintenance) (*alertmanagertypes.PlannedMaintenance, error) {
	return provider.manager.MaintenanceStore().CreatePlannedMaintenance(ctx, schedule)
}

func (provider *provider) UpdateDowntimeSchedule(ctx context.Context, schedule *alertmanagertypes.PostablePlannedMaintenance, id valuer.UUID) error {
	return provider.manager.MaintenanceStore().UpdatePlannedMaintenance(ctx, schedule, id)
}

func (provider *provider) DeleteDowntimeSchedule(ctx context.Context, orgID valuer.UUID, id valuer.UUID) error {
	return provider.manager.MaintenanceStore().DeletePlannedMaintenance(ctx, orgID.StringValue(), id)
}

func (provider *provider) CreateRuleView(ctx context.Context, orgID valuer.UUID, postable ruletypes.PostableRuleView) (*ruletypes.RuleView, error) {
	if err := postable.Validate(); err != nil {
		return nil, err
	}
	view := postable.NewRuleView(orgID)
	if err := provider.ruleStore.CreateRuleView(ctx, view); err != nil {
		return nil, err
	}
	return view, nil
}

func (provider *provider) ListRuleViews(ctx context.Context, orgID valuer.UUID) (*ruletypes.ListableRuleViews, error) {
	views, err := provider.ruleStore.ListRuleViews(ctx, orgID)
	if err != nil {
		return nil, err
	}
	return &ruletypes.ListableRuleViews{Views: views}, nil
}

func (provider *provider) UpdateRuleView(ctx context.Context, orgID valuer.UUID, id valuer.UUID, updatable ruletypes.UpdatableRuleView) (*ruletypes.RuleView, error) {
	if err := updatable.Validate(); err != nil {
		return nil, err
	}
	view, err := provider.ruleStore.GetRuleView(ctx, orgID, id)
	if err != nil {
		return nil, err
	}
	view.Update(updatable)
	if err := provider.ruleStore.UpdateRuleView(ctx, view); err != nil {
		return nil, err
	}
	return view, nil
}

func (provider *provider) DeleteRuleView(ctx context.Context, orgID valuer.UUID, id valuer.UUID) error {
	return provider.ruleStore.DeleteRuleView(ctx, orgID, id)
}
