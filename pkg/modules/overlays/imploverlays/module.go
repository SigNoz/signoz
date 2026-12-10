package imploverlays

import (
	"context"

	"github.com/SigNoz/signoz/pkg/modules/changes"
	"github.com/SigNoz/signoz/pkg/modules/overlays"
	"github.com/SigNoz/signoz/pkg/types/changestypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

type module struct {
	changes changes.Module
}

func NewModule(changesModule changes.Module) overlays.Module {
	return &module{changes: changesModule}
}

func (m *module) ListOverlays(ctx context.Context, orgID valuer.UUID, req *changestypes.PostableOverlays) (*changestypes.Changes, error) {
	if err := req.Validate(); err != nil {
		return nil, err
	}

	return m.changes.ListChanges(ctx, orgID, req.ToChanges())
}
