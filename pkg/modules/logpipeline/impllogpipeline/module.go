package impllogpipeline

import (
	"context"
	"slices"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/factory"
	"github.com/SigNoz/signoz/pkg/modules/logpipeline"
	"github.com/SigNoz/signoz/pkg/sqlstore"
	"github.com/SigNoz/signoz/pkg/types/logpipelinetypes"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

const elementType = "log_pipelines"

type module struct {
	settings      factory.ScopedProviderSettings
	sqlStore      sqlstore.SQLStore
	store         logpipelinetypes.Store
	metadataStore telemetrytypes.MetadataStore
}

func NewModule(sqlStore sqlstore.SQLStore, store logpipelinetypes.Store, metadataStore telemetrytypes.MetadataStore, providerSettings factory.ProviderSettings) logpipeline.Module {
	return &module{
		settings:      factory.NewScopedProviderSettings(providerSettings, "github.com/SigNoz/signoz/pkg/modules/logpipeline/impllogpipeline"),
		sqlStore:      sqlStore,
		store:         store,
		metadataStore: metadataStore,
	}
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

func (m *module) List(ctx context.Context, orgID valuer.UUID, params *logpipelinetypes.ListLogPipelinesParams) (*logpipelinetypes.GettableLogPipelines, error) {
	ordered, err := m.store.List(ctx, orgID)
	if err != nil {
		return nil, err
	}

	pipelines := ordered
	if !params.State.IsZero() {
		pipelines = slices.DeleteFunc(slices.Clone(ordered), func(pipeline *logpipelinetypes.LogPipeline) bool {
			return pipeline.State != params.State
		})
	}

	return logpipelinetypes.NewGettableLogPipelines(pipelines, logpipelinetypes.NewOrderHash(ordered), logpipelinetypes.NewSyncSummary(ordered), m.knownFilterKeys(ctx, orgID, pipelines...)), nil
}

func (m *module) Get(ctx context.Context, orgID valuer.UUID, id valuer.UUID) (*logpipelinetypes.GettableLogPipeline, error) {
	pipeline, err := m.store.Get(ctx, orgID, id)
	if err != nil {
		return nil, err
	}

	return logpipelinetypes.NewGettableLogPipeline(pipeline, m.knownFilterKeys(ctx, orgID, pipeline)), nil
}

func (m *module) Create(ctx context.Context, orgID valuer.UUID, createdBy string, postable *logpipelinetypes.PostableLogPipeline) (*logpipelinetypes.GettableLogPipeline, error) {
	var pipeline *logpipelinetypes.LogPipeline
	err := m.store.RunInTx(ctx, orgID, func(ctx context.Context) error {
		ordered, err := m.store.List(ctx, orgID)
		if err != nil {
			return err
		}

		position, err := postable.Position(ordered)
		if err != nil {
			return err
		}

		pipeline = logpipelinetypes.NewLogPipeline(orgID, createdBy, postable, position)
		if err := m.store.ShiftPositions(ctx, orgID, position, 1); err != nil {
			return err
		}

		return m.store.Create(ctx, pipeline)
	})
	if err != nil {
		return nil, err
	}

	return logpipelinetypes.NewGettableLogPipeline(pipeline, m.knownFilterKeys(ctx, orgID, pipeline)), nil
}

func (m *module) Update(ctx context.Context, orgID valuer.UUID, id valuer.UUID, updatedBy string, updatable *logpipelinetypes.UpdatableLogPipeline) (*logpipelinetypes.GettableLogPipeline, error) {
	var pipeline *logpipelinetypes.LogPipeline
	err := m.store.RunInTx(ctx, orgID, func(ctx context.Context) error {
		var err error
		pipeline, err = m.store.Get(ctx, orgID, id)
		if err != nil {
			return err
		}

		if err := pipeline.Update(updatedBy, updatable); err != nil {
			return err
		}

		return m.store.Update(ctx, pipeline)
	})
	if err != nil {
		return nil, err
	}

	return logpipelinetypes.NewGettableLogPipeline(pipeline, m.knownFilterKeys(ctx, orgID, pipeline)), nil
}

func (m *module) Patch(ctx context.Context, orgID valuer.UUID, id valuer.UUID, updatedBy string, patchable *logpipelinetypes.PatchableLogPipeline) (*logpipelinetypes.GettableLogPipeline, error) {
	var pipeline *logpipelinetypes.LogPipeline
	err := m.store.RunInTx(ctx, orgID, func(ctx context.Context) error {
		var err error
		pipeline, err = m.store.Get(ctx, orgID, id)
		if err != nil {
			return err
		}

		if err := pipeline.Patch(updatedBy, patchable); err != nil {
			return err
		}

		return m.store.Update(ctx, pipeline)
	})
	if err != nil {
		return nil, err
	}

	return logpipelinetypes.NewGettableLogPipeline(pipeline, m.knownFilterKeys(ctx, orgID, pipeline)), nil
}

func (m *module) Delete(ctx context.Context, orgID valuer.UUID, id valuer.UUID) error {
	return m.store.RunInTx(ctx, orgID, func(ctx context.Context) error {
		pipeline, err := m.store.Get(ctx, orgID, id)
		if err != nil {
			return err
		}

		if err := m.store.Delete(ctx, orgID, id); err != nil {
			return err
		}

		return m.store.ShiftPositions(ctx, orgID, pipeline.Position, -1)
	})
}

func (m *module) UpdateOrder(ctx context.Context, orgID valuer.UUID, updatable *logpipelinetypes.UpdatableLogPipelineOrder) error {
	return m.store.RunInTx(ctx, orgID, func(ctx context.Context) error {
		ordered, err := m.store.List(ctx, orgID)
		if err != nil {
			return err
		}

		moved, err := updatable.Apply(ordered)
		if err != nil {
			return err
		}

		for _, pipeline := range moved {
			if err := m.store.Update(ctx, pipeline); err != nil {
				return err
			}
		}

		return nil
	})
}

// knownFilterKeys returns nil when the lookup fails: the warnings it feeds must
// not fail a write that is already saved.
func (m *module) knownFilterKeys(ctx context.Context, orgID valuer.UUID, pipelines ...*logpipelinetypes.LogPipeline) map[string][]*telemetrytypes.TelemetryFieldKey {
	selectors := logpipelinetypes.NewFilterKeySelectors(pipelines)
	if len(selectors) == 0 {
		return nil
	}

	keys, _, err := m.metadataStore.GetKeysMulti(ctx, orgID, selectors)
	if err != nil {
		m.settings.Logger().WarnContext(ctx, "failed to look up the filter keys of log pipelines", errors.Attr(err))
		return nil
	}

	return keys
}
