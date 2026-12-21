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
		content   = `"displayName":"Checkout","filter":"true","spec":{"operators":[{"type":"move","name":"a","spec":{}}]}`
		updatedAt = `"updatedAt":"2026-01-02T15:04:05.123456Z"`
	)

	handler := NewHandler(NewModule(nil))

	// A valid request gets past the handler and reaches the module, which answers 501.
	testCases := []struct {
		name     string
		serve    http.HandlerFunc
		query    string
		body     string
		status   int
		contains string
	}{
		{name: "List", serve: handler.ListV2, status: http.StatusNotImplemented},
		{name: "List_DeletedState", serve: handler.ListV2, query: "?state=deleted", status: http.StatusBadRequest, contains: "state: must be"},
		{name: "List_UnknownState", serve: handler.ListV2, query: "?state=paused", status: http.StatusBadRequest, contains: "state: must be"},
		{name: "Get", serve: handler.GetV2, status: http.StatusNotImplemented},
		{name: "Create", serve: handler.CreateV2, body: `{"name":"checkout",` + content + `}`, status: http.StatusNotImplemented},
		{name: "Create_InvalidJSON", serve: handler.CreateV2, body: `{`, status: http.StatusBadRequest},
		{name: "Create_NoName", serve: handler.CreateV2, body: `{` + content + `}`, status: http.StatusBadRequest, contains: "name: is required"},
		{name: "Create_State", serve: handler.CreateV2, body: `{"name":"checkout","state":"enabled",` + content + `}`, status: http.StatusBadRequest, contains: "unknown field"},
		{name: "Create_UnknownOperatorField", serve: handler.CreateV2, body: `{"name":"checkout","displayName":"a","filter":"true","spec":{"operators":[{"type":"move","name":"a","enable":false,"spec":{}}]}}`, status: http.StatusBadRequest, contains: "unknown field"},
		{name: "Update", serve: handler.UpdateV2, body: `{` + content + `,` + updatedAt + `}`, status: http.StatusNotImplemented},
		{name: "Update_NoUpdatedAt", serve: handler.UpdateV2, body: `{` + content + `}`, status: http.StatusBadRequest, contains: "updatedAt: is required"},
		{name: "Update_Name", serve: handler.UpdateV2, body: `{"name":"renamed",` + content + `,` + updatedAt + `}`, status: http.StatusBadRequest, contains: "unknown field"},
		{name: "Patch", serve: handler.PatchV2, body: `{"state":"enabled",` + updatedAt + `}`, status: http.StatusNotImplemented},
		{name: "Patch_UnknownState", serve: handler.PatchV2, body: `{"state":"paused",` + updatedAt + `}`, status: http.StatusBadRequest, contains: "state: must be"},
		{name: "Delete", serve: handler.DeleteV2, status: http.StatusNotImplemented},
		{name: "UpdateOrder", serve: handler.UpdateOrderV2, body: `{"ids":["019b0000-0000-7000-8000-000000000001","019b0000-0000-7000-8000-000000000002"],"orderHash":"hash"}`, status: http.StatusNotImplemented},
		{name: "UpdateOrder_NoOrderHash", serve: handler.UpdateOrderV2, body: `{"ids":["019b0000-0000-7000-8000-000000000001","019b0000-0000-7000-8000-000000000002"]}`, status: http.StatusBadRequest, contains: "orderHash: is required"},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			req := httptest.NewRequest(http.MethodPost, "/api/v2/log_pipelines"+testCase.query, strings.NewReader(testCase.body))
			req = req.WithContext(authtypes.NewContextWithClaims(context.Background(), authtypes.Claims{OrgID: valuer.GenerateUUID().StringValue()}))
			req = mux.SetURLVars(req, map[string]string{"id": valuer.GenerateUUID().StringValue()})
			rw := httptest.NewRecorder()

			testCase.serve(rw, req)

			assert.Equal(t, testCase.status, rw.Code, rw.Body.String())
			assert.Contains(t, rw.Body.String(), testCase.contains)
		})
	}
}

func TestHandler_InvalidID(t *testing.T) {
	handler := NewHandler(NewModule(nil))

	for name, serve := range map[string]http.HandlerFunc{"Get": handler.GetV2, "Update": handler.UpdateV2, "Patch": handler.PatchV2, "Delete": handler.DeleteV2} {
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
