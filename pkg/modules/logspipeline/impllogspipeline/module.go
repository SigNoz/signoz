package impllogspipeline

import (
	"context"

	"github.com/SigNoz/signoz/pkg/modules/logspipeline"
	"github.com/SigNoz/signoz/pkg/sqlstore"
	"github.com/SigNoz/signoz/pkg/types/logpipelinetypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

const elementType = "log_pipelines"

type module struct {
	sqlStore sqlstore.SQLStore
	store    logpipelinetypes.Store
}

func NewModule(sqlStore sqlstore.SQLStore, store logpipelinetypes.Store) logspipeline.Module {
	return &module{
		sqlStore: sqlStore,
		store:    store,
	}
}

func (module *module) Collect(ctx context.Context, orgID valuer.UUID) (map[string]any, error) {
	subq := module.sqlStore.BunDB().NewSelect().
		TableExpr("agent_config_version").
		ColumnExpr("MAX(version)").
		Where("org_id = ?", orgID).
		Where("element_type = ?", elementType)

	var result struct {
		Total   int `bun:"total"`
		Enabled int `bun:"enabled_count"`
	}
	err := module.sqlStore.BunDB().NewSelect().
		TableExpr("agent_config_element AS e").
		Join("JOIN agent_config_version AS v ON v.id = e.version_id").
		Join("JOIN pipelines AS p ON p.id = e.element_id").
		Where("v.org_id = ?", orgID).
		Where("v.element_type = ?", elementType).
		Where("v.version = (?)", subq).
		ColumnExpr("COUNT(*) AS total").
		ColumnExpr("SUM(CASE WHEN p.enabled THEN 1 ELSE 0 END) AS enabled_count").
		Scan(ctx, &result)
	if err != nil {
		return nil, err
	}

	return map[string]any{
		"logs_pipeline.total.count":   result.Total,
		"logs_pipeline.enabled.count": result.Enabled,
	}, nil
}

func (module *module) List(ctx context.Context, orgID valuer.UUID, params *logpipelinetypes.ListLogPipelinesParams) (*logpipelinetypes.ListableLogPipelines, error) {
	pipelines, total, err := module.store.List(ctx, orgID, params)
	if err != nil {
		return nil, err
	}

	return logpipelinetypes.NewListableLogPipelines(pipelines, total), nil
}

func (module *module) Get(ctx context.Context, orgID valuer.UUID, id valuer.UUID) (*logpipelinetypes.GettableLogPipeline, error) {
	pipeline, err := module.store.Get(ctx, orgID, id)
	if err != nil {
		return nil, err
	}

	return pipeline, nil
}

func (module *module) Create(ctx context.Context, orgID valuer.UUID, createdBy string, postable *logpipelinetypes.PostableLogPipeline) (*logpipelinetypes.GettableLogPipeline, error) {
	pipeline := logpipelinetypes.NewLogPipeline(orgID, createdBy, postable)
	if err := module.store.Create(ctx, pipeline); err != nil {
		return nil, err
	}

	return pipeline, nil
}

func (module *module) Update(ctx context.Context, orgID valuer.UUID, id valuer.UUID, updatedBy string, updatable *logpipelinetypes.UpdatableLogPipeline) (*logpipelinetypes.GettableLogPipeline, error) {
	pipeline := logpipelinetypes.NewUpdatedLogPipeline(orgID, id, updatedBy, updatable)
	if err := module.store.Update(ctx, pipeline, updatable.UpdatedAt, "display_name", "description", "filter", "data", "state"); err != nil {
		return nil, err
	}

	return pipeline, nil
}

func (module *module) Delete(ctx context.Context, orgID valuer.UUID, id valuer.UUID) error {
	return module.store.Delete(ctx, orgID, id)
}

func (module *module) UpdateOrder(ctx context.Context, orgID valuer.UUID, updatable *logpipelinetypes.UpdatableLogPipelineOrder) error {
	return module.store.RunInTx(ctx, func(ctx context.Context) error {
		ordered, err := module.store.ListByOrgID(ctx, orgID)
		if err != nil {
			return err
		}

		moves, err := updatable.Apply(ordered)
		if err != nil {
			return err
		}
		if len(moves) == 0 {
			return nil
		}

		return module.store.UpdatePositions(ctx, orgID, moves)
	})
}
