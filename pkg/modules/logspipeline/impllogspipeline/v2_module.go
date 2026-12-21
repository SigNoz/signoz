package impllogspipeline

import (
	"context"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/types/logpipelinetypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

func (m *module) ListV2(_ context.Context, _ valuer.UUID, _ *logpipelinetypes.ListLogPipelinesParams) (*logpipelinetypes.GettableLogPipelines, error) {
	return nil, errors.New(errors.TypeUnsupported, errors.CodeUnsupported, "listing log pipelines is not implemented yet")
}

func (m *module) GetV2(_ context.Context, _ valuer.UUID, _ valuer.UUID) (*logpipelinetypes.GettableLogPipeline, error) {
	return nil, errors.New(errors.TypeUnsupported, errors.CodeUnsupported, "getting a log pipeline is not implemented yet")
}

func (m *module) CreateV2(_ context.Context, _ valuer.UUID, _ string, _ *logpipelinetypes.PostableLogPipeline) (*logpipelinetypes.GettableLogPipeline, error) {
	return nil, errors.New(errors.TypeUnsupported, errors.CodeUnsupported, "creating a log pipeline is not implemented yet")
}

func (m *module) UpdateV2(_ context.Context, _ valuer.UUID, _ valuer.UUID, _ string, _ *logpipelinetypes.UpdatableLogPipeline) (*logpipelinetypes.GettableLogPipeline, error) {
	return nil, errors.New(errors.TypeUnsupported, errors.CodeUnsupported, "updating a log pipeline is not implemented yet")
}

func (m *module) PatchV2(_ context.Context, _ valuer.UUID, _ valuer.UUID, _ string, _ *logpipelinetypes.PatchableLogPipeline) (*logpipelinetypes.GettableLogPipeline, error) {
	return nil, errors.New(errors.TypeUnsupported, errors.CodeUnsupported, "patching a log pipeline is not implemented yet")
}

func (m *module) DeleteV2(_ context.Context, _ valuer.UUID, _ valuer.UUID) error {
	return errors.New(errors.TypeUnsupported, errors.CodeUnsupported, "deleting a log pipeline is not implemented yet")
}

func (m *module) UpdateOrderV2(_ context.Context, _ valuer.UUID, _ string, _ *logpipelinetypes.UpdatableLogPipelineOrder) error {
	return errors.New(errors.TypeUnsupported, errors.CodeUnsupported, "reordering log pipelines is not implemented yet")
}
