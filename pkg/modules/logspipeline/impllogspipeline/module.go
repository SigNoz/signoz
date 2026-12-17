package impllogspipeline

import (
	"context"
	"time"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/modules/logspipeline"
	"github.com/SigNoz/signoz/pkg/sqlstore"
	"github.com/SigNoz/signoz/pkg/types/logspipelinetypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

const elementType = "log_pipelines"

type module struct {
	sqlStore sqlstore.SQLStore
}

func NewModule(sqlStore sqlstore.SQLStore) logspipeline.Module {
	return &module{sqlStore: sqlStore}
}

func (m *module) Collect(ctx context.Context, orgID valuer.UUID) (map[string]any, error) {
	subq := m.sqlStore.BunDB().NewSelect().
		TableExpr("agent_config_version").
		ColumnExpr("MAX(version)").
		Where("org_id = ?", orgID).
		Where("element_type = ?", elementType)

	var result struct {
		Total   int `bun:"total"`
		Enabled int `bun:"enabled_count"`
	}
	err := m.sqlStore.BunDB().NewSelect().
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

func (m *module) List(_ context.Context, _ valuer.UUID, _ *logspipelinetypes.ListPipelinesParams) (*logspipelinetypes.GettablePipelines, error) {
	return nil, errors.New(errors.TypeUnsupported, errors.CodeUnsupported, "listing logs pipelines is not implemented yet")
}

func (m *module) Get(_ context.Context, _ valuer.UUID, _ string) (*logspipelinetypes.GettablePipeline, error) {
	return nil, errors.New(errors.TypeUnsupported, errors.CodeUnsupported, "getting a logs pipeline is not implemented yet")
}

func (m *module) Create(_ context.Context, _ valuer.UUID, _ string, _ *logspipelinetypes.PostablePipeline) (*logspipelinetypes.GettablePipeline, error) {
	return nil, errors.New(errors.TypeUnsupported, errors.CodeUnsupported, "creating a logs pipeline is not implemented yet")
}

func (m *module) Update(_ context.Context, _ valuer.UUID, _ string, _ string, _ *logspipelinetypes.UpdatablePipeline) (*logspipelinetypes.GettablePipeline, error) {
	return nil, errors.New(errors.TypeUnsupported, errors.CodeUnsupported, "updating a logs pipeline is not implemented yet")
}

func (m *module) UpdateState(_ context.Context, _ valuer.UUID, _ string, _ string, _ *logspipelinetypes.UpdatablePipelineState) (*logspipelinetypes.GettablePipeline, error) {
	return nil, errors.New(errors.TypeUnsupported, errors.CodeUnsupported, "updating the state of a logs pipeline is not implemented yet")
}

func (m *module) Delete(_ context.Context, _ valuer.UUID, _ string, _ string, _ time.Time) error {
	return errors.New(errors.TypeUnsupported, errors.CodeUnsupported, "deleting a logs pipeline is not implemented yet")
}

func (m *module) UpdateOrder(_ context.Context, _ valuer.UUID, _ string, _ *logspipelinetypes.UpdatablePipelineOrder) error {
	return errors.New(errors.TypeUnsupported, errors.CodeUnsupported, "reordering logs pipelines is not implemented yet")
}
