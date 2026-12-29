package impllogpipeline

import (
	"context"

	"github.com/SigNoz/signoz/pkg/modules/logpipeline"
	"github.com/SigNoz/signoz/pkg/types/logpipelinetypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

type module struct {
	store          logpipelinetypes.Store
	compileContext logpipelinetypes.CompileContext
}

func NewModule(store logpipelinetypes.Store, compileContext logpipelinetypes.CompileContext) logpipeline.Module {
	return &module{store: store, compileContext: compileContext}
}

func (module *module) Collect(ctx context.Context, orgID valuer.UUID) (map[string]any, error) {
	total, enabled, err := module.store.CountV1(ctx, orgID)
	if err != nil {
		return nil, err
	}

	return map[string]any{
		"logpipeline.total.count":   total,
		"logpipeline.enabled.count": enabled,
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
	if err := module.validatePipeline(ctx, pipeline); err != nil {
		return nil, err
	}

	if err := module.store.Create(ctx, pipeline); err != nil {
		return nil, err
	}

	return pipeline, nil
}

func (module *module) Update(ctx context.Context, orgID valuer.UUID, id valuer.UUID, updatedBy string, updatable *logpipelinetypes.UpdatableLogPipeline) (*logpipelinetypes.GettableLogPipeline, error) {
	pipeline := logpipelinetypes.NewUpdatedLogPipeline(orgID, id, updatedBy, updatable)

	stored, err := module.store.Get(ctx, orgID, id)
	if err != nil {
		return nil, err
	}
	// The name is not updatable, and the compiled operator ids come from it.
	pipeline.Name = stored.Name

	if err := module.validatePipeline(ctx, pipeline); err != nil {
		return nil, err
	}

	if err := module.store.Update(ctx, pipeline, updatable.UpdatedAt, "display_name", "description", "filter", "spec", "state"); err != nil {
		return nil, err
	}

	return pipeline, nil
}

func (module *module) Delete(ctx context.Context, orgID valuer.UUID, id valuer.UUID) error {
	return module.store.Delete(ctx, orgID, id)
}

func (module *module) UpdatePosition(ctx context.Context, orgID valuer.UUID, updatable *logpipelinetypes.UpdatableLogPipelinePosition) error {
	return module.store.UpdatePositionByOrgID(ctx, orgID, updatable)
}

// validatePipeline checks that the pipeline would load on a collector, whatever its state.
func (module *module) validatePipeline(ctx context.Context, pipeline *logpipelinetypes.LogPipeline) error {
	config, err := logpipelinetypes.NewCollectorConfig([]*logpipelinetypes.LogPipeline{pipeline}, module.compileContext)
	if err != nil {
		return err
	}

	return config.Validate(ctx)
}
