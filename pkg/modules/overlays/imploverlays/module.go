package imploverlays

import (
	"context"

	"github.com/SigNoz/signoz/pkg/modules/changes"
	"github.com/SigNoz/signoz/pkg/modules/overlays"
	"github.com/SigNoz/signoz/pkg/types/overlaytypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

type module struct {
	changes changes.Module
}

func NewModule(changes changes.Module) overlays.Module {
	return &module{changes: changes}
}

func (module *module) ListOverlays(ctx context.Context, orgID valuer.UUID, postable *overlaytypes.PostableOverlays) (*overlaytypes.Overlays, error) {
	changes, err := module.changes.ListChanges(ctx, orgID, overlaytypes.NewPostableChangesFromPostableOverlays(postable))
	if err != nil {
		return nil, err
	}

	return overlaytypes.NewOverlaysFromChanges(changes), nil
}
