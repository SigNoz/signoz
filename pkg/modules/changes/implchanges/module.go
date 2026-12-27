package implchanges

import (
	"context"

	"github.com/SigNoz/signoz/pkg/modules/changes"
	"github.com/SigNoz/signoz/pkg/types/changetypes"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

type module struct {
	store changetypes.Store
}

func NewModule(store changetypes.Store) changes.Module {
	return &module{store: store}
}

func (module *module) ListChanges(ctx context.Context, orgID valuer.UUID, postable *changetypes.PostableChanges) (*changetypes.Changes, error) {
	query := changetypes.NewQueryFromPostableChanges(postable)

	storableDeployments, total, err := module.store.ListDeployments(ctx, orgID, query)
	if err != nil {
		return nil, err
	}

	historyAvailableFrom, err := module.store.ListHistoryAvailableFrom(ctx, orgID, query.Kind)
	if err != nil {
		return nil, err
	}

	return changetypes.NewChanges(changetypes.NewChangesFromStorableDeployments(storableDeployments), total, historyAvailableFrom, nil), nil
}

func (module *module) ListFieldKeys(ctx context.Context, orgID valuer.UUID, params *changetypes.PostableFieldKeysParams) (*telemetrytypes.GettableFieldKeys, error) {
	storedKeys, err := module.store.ListFieldKeys(ctx, orgID, changetypes.NewFieldsQueryFromPostableFieldKeysParams(params))
	if err != nil {
		return nil, err
	}

	return changetypes.NewGettableFieldKeys(storedKeys, params), nil
}

func (module *module) ListFieldValues(ctx context.Context, orgID valuer.UUID, params *changetypes.PostableFieldValuesParams) (*telemetrytypes.GettableFieldValues, error) {
	storedValues, err := module.store.ListFieldValues(ctx, orgID, changetypes.NewFieldsQueryFromPostableFieldValuesParams(params))
	if err != nil {
		return nil, err
	}

	return changetypes.NewGettableFieldValues(storedValues, params), nil
}
