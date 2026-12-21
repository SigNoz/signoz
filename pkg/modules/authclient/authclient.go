package authclient

import (
	"context"
	"net/http"

	"github.com/SigNoz/signoz/pkg/statsreporter"
	"github.com/SigNoz/signoz/pkg/types/authtypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

type Module interface {
	List(context.Context, valuer.UUID, *authtypes.ListAuthClientsParams) ([]*authtypes.AuthClient, int64, error)
	Get(context.Context, valuer.UUID, valuer.UUID) (*authtypes.AuthClient, error)
	GetByOrgIDAndClientID(context.Context, valuer.UUID, string) (*authtypes.AuthClient, error)

	// Lists the auth clients with the client ID across all orgs; managed auth clients share one client ID in every org.
	ListByClientID(context.Context, string) ([]*authtypes.AuthClient, error)
	Create(context.Context, valuer.UUID, *authtypes.PostableAuthClient) (*authtypes.AuthClient, error)
	Update(context.Context, valuer.UUID, valuer.UUID, *authtypes.UpdatableAuthClient) error
	Delete(context.Context, valuer.UUID, valuer.UUID) error

	statsreporter.StatsCollector
}

type Handler interface {
	List(http.ResponseWriter, *http.Request)
	Get(http.ResponseWriter, *http.Request)
	Create(http.ResponseWriter, *http.Request)
	Update(http.ResponseWriter, *http.Request)
	Delete(http.ResponseWriter, *http.Request)
}
