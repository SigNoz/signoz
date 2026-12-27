package changes

import (
	"context"
	"net/http"

	"github.com/SigNoz/signoz/pkg/types/changetypes"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

type Module interface {
	ListChanges(context.Context, valuer.UUID, *changetypes.PostableChanges) (*changetypes.Changes, error)

	ListFieldKeys(context.Context, valuer.UUID, *changetypes.PostableFieldKeysParams) (*telemetrytypes.GettableFieldKeys, error)

	ListFieldValues(context.Context, valuer.UUID, *changetypes.PostableFieldValuesParams) (*telemetrytypes.GettableFieldValues, error)
}

type Handler interface {
	ListChanges(http.ResponseWriter, *http.Request)

	ListFieldKeys(http.ResponseWriter, *http.Request)

	ListFieldValues(http.ResponseWriter, *http.Request)
}
