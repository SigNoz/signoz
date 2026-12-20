package implauthclient

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/modules/authclient/authclienttest"
	"github.com/SigNoz/signoz/pkg/types/authtypes"
	"github.com/SigNoz/signoz/pkg/valuer"
	"github.com/gorilla/mux"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
	"github.com/stretchr/testify/require"
)

func newHandlerRequest(t *testing.T, method string, target string, body []byte, orgID valuer.UUID) *http.Request {
	t.Helper()
	req := httptest.NewRequest(method, target, bytes.NewReader(body))
	return req.WithContext(authtypes.NewContextWithClaims(req.Context(), authtypes.Claims{OrgID: orgID.String()}))
}

func TestHandlerList(t *testing.T) {
	module := authclienttest.NewMockModule(t)
	handler := NewHandler(module)
	orgID := valuer.GenerateUUID()
	client := newTestCustomClient(t, orgID, "lens")
	module.On("ListByOrgID", mock.Anything, orgID).Return([]*authtypes.AuthClient{client}, nil)
	req := newHandlerRequest(t, http.MethodGet, "/api/v1/auth_clients", nil, orgID)
	rw := httptest.NewRecorder()

	handler.List(rw, req)

	assert.Equal(t, http.StatusOK, rw.Code)
	var response struct {
		Data []authtypes.GettableAuthClient `json:"data"`
	}
	require.NoError(t, json.Unmarshal(rw.Body.Bytes(), &response))
	require.Len(t, response.Data, 1)
	assert.Equal(t, client.ID, response.Data[0].ID)
	assert.Equal(t, client.RedirectURIs, response.Data[0].RedirectURIs)
	module.AssertExpectations(t)
}

func TestHandlerGet(t *testing.T) {
	module := authclienttest.NewMockModule(t)
	handler := NewHandler(module)
	orgID := valuer.GenerateUUID()
	client := newTestCustomClient(t, orgID, "lens")
	module.On("Get", mock.Anything, orgID, client.ID).Return(client, nil)
	req := newHandlerRequest(t, http.MethodGet, "/api/v1/auth_clients/"+client.ID.String(), nil, orgID)
	req = mux.SetURLVars(req, map[string]string{"id": client.ID.String()})
	rw := httptest.NewRecorder()

	handler.Get(rw, req)

	assert.Equal(t, http.StatusOK, rw.Code)
	var response struct {
		Data authtypes.GettableAuthClient `json:"data"`
	}
	require.NoError(t, json.Unmarshal(rw.Body.Bytes(), &response))
	assert.Equal(t, client.ID, response.Data.ID)
	module.AssertExpectations(t)
}

func TestHandlerCreate(t *testing.T) {
	module := authclienttest.NewMockModule(t)
	handler := NewHandler(module)
	orgID := valuer.GenerateUUID()
	client := newTestCustomClient(t, orgID, "lens")
	module.On("Create", mock.Anything, orgID, mock.MatchedBy(func(postable *authtypes.PostableAuthClient) bool {
		return postable.Name == "lens" && postable.DisplayName == "Lens"
	})).Return(client, nil)
	req := newHandlerRequest(t, http.MethodPost, "/api/v1/auth_clients", []byte(`{"name":"lens","displayName":"Lens","grantTypes":["authorization_code"]}`), orgID)
	rw := httptest.NewRecorder()

	handler.Create(rw, req)

	assert.Equal(t, http.StatusCreated, rw.Code)
	var response struct {
		Data struct {
			ID valuer.UUID `json:"id"`
		} `json:"data"`
	}
	require.NoError(t, json.Unmarshal(rw.Body.Bytes(), &response))
	assert.Equal(t, client.ID, response.Data.ID)
	module.AssertExpectations(t)
}

func TestHandlerUpdate(t *testing.T) {
	module := authclienttest.NewMockModule(t)
	handler := NewHandler(module)
	orgID := valuer.GenerateUUID()
	id := valuer.GenerateUUID()
	module.On("Update", mock.Anything, orgID, id, mock.MatchedBy(func(updatable *authtypes.UpdatableAuthClient) bool {
		return updatable.Enabled != nil && *updatable.Enabled
	})).Return(nil)
	req := newHandlerRequest(t, http.MethodPut, "/api/v1/auth_clients/"+id.String(), []byte(`{"enabled":true}`), orgID)
	req = mux.SetURLVars(req, map[string]string{"id": id.String()})
	rw := httptest.NewRecorder()

	handler.Update(rw, req)

	assert.Equal(t, http.StatusNoContent, rw.Code)
	module.AssertExpectations(t)
}

func TestHandlerDelete(t *testing.T) {
	module := authclienttest.NewMockModule(t)
	handler := NewHandler(module)
	orgID := valuer.GenerateUUID()
	id := valuer.GenerateUUID()
	module.On("Delete", mock.Anything, orgID, id).Return(nil)
	req := newHandlerRequest(t, http.MethodDelete, "/api/v1/auth_clients/"+id.String(), nil, orgID)
	req = mux.SetURLVars(req, map[string]string{"id": id.String()})
	rw := httptest.NewRecorder()

	handler.Delete(rw, req)

	assert.Equal(t, http.StatusNoContent, rw.Code)
	module.AssertExpectations(t)
}

func TestHandlerRejectsInvalidUUID(t *testing.T) {
	module := authclienttest.NewMockModule(t)
	handler := NewHandler(module)
	orgID := valuer.GenerateUUID()
	req := newHandlerRequest(t, http.MethodGet, "/api/v1/auth_clients/not-a-uuid", nil, orgID)
	req = mux.SetURLVars(req, map[string]string{"id": "not-a-uuid"})
	rw := httptest.NewRecorder()

	handler.Get(rw, req)

	assert.Equal(t, http.StatusBadRequest, rw.Code)
	module.AssertNotCalled(t, "Get", mock.Anything, mock.Anything, mock.Anything)
}

func TestHandlerReturnsModuleError(t *testing.T) {
	module := authclienttest.NewMockModule(t)
	handler := NewHandler(module)
	orgID := valuer.GenerateUUID()
	id := valuer.GenerateUUID()
	module.On("Get", mock.Anything, orgID, id).Return(nil, errors.NewNotFoundf(authtypes.ErrCodeAuthClientNotFound, "auth client not found"))
	req := newHandlerRequest(t, http.MethodGet, "/api/v1/auth_clients/"+id.String(), nil, orgID)
	req = mux.SetURLVars(req, map[string]string{"id": id.String()})
	rw := httptest.NewRecorder()

	handler.Get(rw, req)

	assert.Equal(t, http.StatusNotFound, rw.Code)
	module.AssertExpectations(t)
}
