package implauthclient

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/modules/authclient"
	"github.com/SigNoz/signoz/pkg/modules/authclient/authclienttest"
	"github.com/SigNoz/signoz/pkg/types/authtypes"
	"github.com/SigNoz/signoz/pkg/valuer"
	"github.com/gorilla/mux"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
	"github.com/stretchr/testify/require"
)

func TestHandler(t *testing.T) {
	orgID := valuer.GenerateUUID()
	client := newTestCustomClient(t, orgID, "lens")

	gettableClient, err := json.Marshal(client)
	require.NoError(t, err)

	testCases := []struct {
		name               string
		method             string
		id                 string
		body               string
		setup              func(*authclienttest.MockModule)
		serve              func(authclient.Handler) http.HandlerFunc
		expectedStatusCode int
		expectedData       string
	}{
		{
			name:   "List",
			method: http.MethodGet,
			setup: func(module *authclienttest.MockModule) {
				module.On("ListByOrgID", mock.Anything, orgID).Return([]*authtypes.AuthClient{client}, nil)
			},
			serve:              func(handler authclient.Handler) http.HandlerFunc { return handler.List },
			expectedStatusCode: http.StatusOK,
			expectedData:       "[" + string(gettableClient) + "]",
		},
		{
			name:   "Get",
			method: http.MethodGet,
			id:     client.ID.String(),
			setup: func(module *authclienttest.MockModule) {
				module.On("Get", mock.Anything, orgID, client.ID).Return(client, nil)
			},
			serve:              func(handler authclient.Handler) http.HandlerFunc { return handler.Get },
			expectedStatusCode: http.StatusOK,
			expectedData:       string(gettableClient),
		},
		{
			name:               "Get_InvalidID_BadRequest",
			method:             http.MethodGet,
			id:                 "not-a-uuid",
			setup:              func(*authclienttest.MockModule) {},
			serve:              func(handler authclient.Handler) http.HandlerFunc { return handler.Get },
			expectedStatusCode: http.StatusBadRequest,
		},
		{
			name:   "Get_ModuleNotFound_NotFound",
			method: http.MethodGet,
			id:     client.ID.String(),
			setup: func(module *authclienttest.MockModule) {
				module.On("Get", mock.Anything, orgID, client.ID).Return(nil, errors.NewNotFoundf(authtypes.ErrCodeAuthClientNotFound, "auth client not found"))
			},
			serve:              func(handler authclient.Handler) http.HandlerFunc { return handler.Get },
			expectedStatusCode: http.StatusNotFound,
		},
		{
			name:   "Create",
			method: http.MethodPost,
			body:   `{"name":"lens","displayName":"Lens","redirectUris":["https://example.com/callback"],"grantTypes":["authorization_code"]}`,
			setup: func(module *authclienttest.MockModule) {
				module.On("Create", mock.Anything, orgID, mock.MatchedBy(func(postable *authtypes.PostableAuthClient) bool {
					return postable.Name == "lens" && postable.DisplayName == "Lens"
				})).Return(client, nil)
			},
			serve:              func(handler authclient.Handler) http.HandlerFunc { return handler.Create },
			expectedStatusCode: http.StatusCreated,
			expectedData:       `{"id":"` + client.ID.String() + `"}`,
		},
		{
			name:   "Update",
			method: http.MethodPut,
			id:     client.ID.String(),
			body:   `{"enabled":true}`,
			setup: func(module *authclienttest.MockModule) {
				module.On("Update", mock.Anything, orgID, client.ID, mock.MatchedBy(func(updatable *authtypes.UpdatableAuthClient) bool {
					return updatable.Enabled != nil && *updatable.Enabled
				})).Return(nil)
			},
			serve:              func(handler authclient.Handler) http.HandlerFunc { return handler.Update },
			expectedStatusCode: http.StatusNoContent,
		},
		{
			name:   "Delete",
			method: http.MethodDelete,
			id:     client.ID.String(),
			setup: func(module *authclienttest.MockModule) {
				module.On("Delete", mock.Anything, orgID, client.ID).Return(nil)
			},
			serve:              func(handler authclient.Handler) http.HandlerFunc { return handler.Delete },
			expectedStatusCode: http.StatusNoContent,
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			module := authclienttest.NewMockModule(t)
			testCase.setup(module)

			req := httptest.NewRequest(testCase.method, "/api/v1/auth_clients", strings.NewReader(testCase.body))
			req = req.WithContext(authtypes.NewContextWithClaims(req.Context(), authtypes.Claims{OrgID: orgID.String()}))
			req = mux.SetURLVars(req, map[string]string{"id": testCase.id})
			rw := httptest.NewRecorder()

			testCase.serve(NewHandler(module))(rw, req)

			assert.Equal(t, testCase.expectedStatusCode, rw.Code)

			if testCase.expectedData == "" {
				return
			}

			var response struct {
				Data json.RawMessage `json:"data"`
			}
			require.NoError(t, json.Unmarshal(rw.Body.Bytes(), &response))
			assert.JSONEq(t, testCase.expectedData, string(response.Data))
		})
	}
}
