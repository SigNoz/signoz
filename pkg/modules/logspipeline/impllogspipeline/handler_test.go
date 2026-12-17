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
		{name: "List", serve: handler.List, status: http.StatusNotImplemented},
		{name: "List_Deleted", serve: handler.List, query: "?state=deleted", status: http.StatusNotImplemented},
		{name: "List_UnknownState", serve: handler.List, query: "?state=paused", status: http.StatusBadRequest, contains: "state: must be"},
		{name: "Get", serve: handler.Get, status: http.StatusNotImplemented},
		{name: "Create", serve: handler.Create, body: `{"name":"checkout",` + content + `}`, status: http.StatusNotImplemented},
		{name: "Create_InvalidJSON", serve: handler.Create, body: `{`, status: http.StatusBadRequest},
		{name: "Create_ReservedName", serve: handler.Create, body: `{"name":"order",` + content + `}`, status: http.StatusBadRequest, contains: "is reserved"},
		{name: "Create_State", serve: handler.Create, body: `{"name":"checkout","state":"enabled",` + content + `}`, status: http.StatusBadRequest, contains: "unknown field"},
		{name: "Create_UnknownOperatorField", serve: handler.Create, body: `{"name":"checkout","displayName":"a","filter":"true","spec":{"operators":[{"type":"move","name":"a","enable":false,"spec":{}}]}}`, status: http.StatusBadRequest, contains: "unknown field"},
		{name: "Update", serve: handler.Update, body: `{` + content + `,` + updatedAt + `}`, status: http.StatusNotImplemented},
		{name: "Update_NoUpdatedAt", serve: handler.Update, body: `{` + content + `}`, status: http.StatusBadRequest, contains: "updatedAt: is required"},
		{name: "UpdateState", serve: handler.UpdateState, body: `{"state":"enabled",` + updatedAt + `}`, status: http.StatusNotImplemented},
		{name: "UpdateState_UnknownState", serve: handler.UpdateState, body: `{"state":"paused",` + updatedAt + `}`, status: http.StatusBadRequest, contains: "state: must be"},
		{name: "Delete", serve: handler.Delete, query: "?updatedAt=2026-01-02T15:04:05.123456Z", status: http.StatusNotImplemented},
		{name: "Delete_NoUpdatedAt", serve: handler.Delete, status: http.StatusBadRequest, contains: "updatedAt: is required"},
		{name: "Delete_InvalidUpdatedAt", serve: handler.Delete, query: "?updatedAt=yesterday", status: http.StatusBadRequest},
		{name: "UpdateOrder", serve: handler.UpdateOrder, body: `{"names":["a","b"],"orderHash":"hash"}`, status: http.StatusNotImplemented},
		{name: "UpdateOrder_NoOrderHash", serve: handler.UpdateOrder, body: `{"names":["a","b"]}`, status: http.StatusBadRequest, contains: "orderHash: is required"},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			req := httptest.NewRequest(http.MethodPost, "/api/v2/logs/pipelines"+testCase.query, strings.NewReader(testCase.body))
			req = req.WithContext(authtypes.NewContextWithClaims(context.Background(), authtypes.Claims{OrgID: valuer.GenerateUUID().StringValue()}))
			req = mux.SetURLVars(req, map[string]string{"name": "checkout"})
			rw := httptest.NewRecorder()

			testCase.serve(rw, req)

			assert.Equal(t, testCase.status, rw.Code, rw.Body.String())
			assert.Contains(t, rw.Body.String(), testCase.contains)
		})
	}
}
