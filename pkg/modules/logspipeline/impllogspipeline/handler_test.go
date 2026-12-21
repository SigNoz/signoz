package impllogspipeline

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/SigNoz/signoz/pkg/types/authtypes"
	"github.com/SigNoz/signoz/pkg/valuer"
	"github.com/gorilla/mux"
	"github.com/stretchr/testify/assert"
)

func TestHandler(t *testing.T) {
	const (
		content   = `"displayName":"Checkout","filter":"true","spec":{"operators":[{"type":"move","name":"a","enabled":true,"spec":{}}]}`
		updatedAt = `"updatedAt":"2026-01-02T15:04:05.123456Z"`
	)

	orgID := valuer.GenerateUUID()
	handler := NewHandler(newTestModule(t, orgID))

	// The id in the path does not exist, so a valid request for one pipeline gets a 404 from the module.
	testCases := []struct {
		name     string
		serve    http.HandlerFunc
		query    string
		body     string
		status   int
		contains string
	}{
		{name: "List", serve: handler.List, status: http.StatusOK},
		{name: "List_Page", serve: handler.List, query: "?query=state+%3D+%27disabled%27&limit=50&offset=10", status: http.StatusOK},
		{name: "List_NegativeLimit", serve: handler.List, query: "?limit=-1", status: http.StatusBadRequest, contains: "limit: must be"},
		{name: "List_NegativeOffset", serve: handler.List, query: "?offset=-1", status: http.StatusBadRequest, contains: "offset: must be"},
		{name: "List_UnknownKey", serve: handler.List, query: "?query=owner+%3D+%27me%27", status: http.StatusBadRequest, contains: "unknown key"},
		{name: "Get", serve: handler.Get, status: http.StatusNotFound},
		{name: "Create", serve: handler.Create, body: `{"name":"checkout",` + content + `}`, status: http.StatusCreated},
		{name: "Create_InvalidJSON", serve: handler.Create, body: `{`, status: http.StatusBadRequest},
		{name: "Create_NoName", serve: handler.Create, body: `{` + content + `}`, status: http.StatusBadRequest, contains: "name: is required"},
		{name: "Create_State", serve: handler.Create, body: `{"name":"checkout","state":"enabled",` + content + `}`, status: http.StatusBadRequest, contains: "unknown field"},
		{name: "Create_OperatorNoEnabled", serve: handler.Create, body: `{"name":"checkout","displayName":"a","filter":"true","spec":{"operators":[{"type":"move","name":"a","spec":{}}]}}`, status: http.StatusBadRequest, contains: "spec.operators[0].enabled: is required"},
		{name: "Create_UnknownOperatorField", serve: handler.Create, body: `{"name":"checkout","displayName":"a","filter":"true","spec":{"operators":[{"type":"move","name":"a","enable":false,"spec":{}}]}}`, status: http.StatusBadRequest, contains: "unknown field"},
		{name: "Update", serve: handler.Update, body: `{` + content + `,` + updatedAt + `}`, status: http.StatusNotFound},
		{name: "Update_NoUpdatedAt", serve: handler.Update, body: `{` + content + `}`, status: http.StatusBadRequest, contains: "updatedAt: is required"},
		{name: "Update_Name", serve: handler.Update, body: `{"name":"renamed",` + content + `,` + updatedAt + `}`, status: http.StatusBadRequest, contains: "unknown field"},
		{name: "Patch", serve: handler.Patch, body: `{"state":"enabled",` + updatedAt + `}`, status: http.StatusNotFound},
		{name: "Patch_UnknownState", serve: handler.Patch, body: `{"state":"paused",` + updatedAt + `}`, status: http.StatusBadRequest, contains: "state: must be"},
		{name: "Delete", serve: handler.Delete, status: http.StatusNotFound},
		{name: "UpdateOrder", serve: handler.UpdateOrder, body: `{"ids":["019b0000-0000-7000-8000-000000000001","019b0000-0000-7000-8000-000000000002"]}`, status: http.StatusBadRequest, contains: "no pipeline with id"},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			req := httptest.NewRequest(http.MethodPost, "/api/v2/log_pipelines"+testCase.query, strings.NewReader(testCase.body))
			req = req.WithContext(authtypes.NewContextWithClaims(context.Background(), authtypes.Claims{OrgID: orgID.StringValue()}))
			req = mux.SetURLVars(req, map[string]string{"id": valuer.GenerateUUID().StringValue()})
			rw := httptest.NewRecorder()

			testCase.serve(rw, req)

			assert.Equal(t, testCase.status, rw.Code, rw.Body.String())
			assert.Contains(t, rw.Body.String(), testCase.contains)
		})
	}
}

func TestHandler_InvalidID(t *testing.T) {
	handler := NewHandler(newTestModule(t))

	for name, serve := range map[string]http.HandlerFunc{"Get": handler.Get, "Update": handler.Update, "Patch": handler.Patch, "Delete": handler.Delete} {
		t.Run(name, func(t *testing.T) {
			req := httptest.NewRequest(http.MethodPost, "/api/v2/log_pipelines/checkout", nil)
			req = req.WithContext(authtypes.NewContextWithClaims(context.Background(), authtypes.Claims{OrgID: valuer.GenerateUUID().StringValue()}))
			req = mux.SetURLVars(req, map[string]string{"id": "checkout"})
			rw := httptest.NewRecorder()

			serve(rw, req)

			assert.Equal(t, http.StatusBadRequest, rw.Code, rw.Body.String())
			assert.Contains(t, rw.Body.String(), "invalid uuid")
		})
	}
}
