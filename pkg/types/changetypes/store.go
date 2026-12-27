package changetypes

import (
	"context"

	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

type Store interface {
	// ListDeployments returns one page of deployments and the count of all that matched.
	ListDeployments(context.Context, valuer.UUID, *Query) ([]*StorableDeployment, uint64, error)

	// ListFieldKeys returns the label and metadata keys seen in the range. Column keys are not included.
	ListFieldKeys(context.Context, valuer.UUID, *FieldsQuery) ([]string, error)

	ListFieldValues(context.Context, valuer.UUID, *FieldsQuery) ([]string, error)

	// ListHistoryAvailableFrom returns, per signal, the earliest time a detected change is held for.
	ListHistoryAvailableFrom(context.Context, valuer.UUID, Kind) (map[telemetrytypes.Signal]int64, error)
}
