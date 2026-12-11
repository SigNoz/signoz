package app

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/query-service/interfaces"
	"github.com/SigNoz/signoz/pkg/query-service/model"
	"github.com/SigNoz/signoz/pkg/types/authtypes"
	"github.com/SigNoz/signoz/pkg/types/retentiontypes"
)

func TestPrepareQuery(t *testing.T) {
	type testCase struct {
		name        string
		postData    *model.DashboardVars
		query       string
		expectedErr bool
		errMsg      string
	}

	testCases := []testCase{
		{
			name: "test empty query",
			postData: &model.DashboardVars{
				Query: "",
			},
			expectedErr: true,
			errMsg:      "query is required",
		},
		{
			name: "test query with no variables",
			postData: &model.DashboardVars{
				Query: "select * from table",
			},
			expectedErr: false,
			query:       "select * from table",
		},
		{
			name: "test query with variables",
			postData: &model.DashboardVars{
				Query: "select * from table where id = {{.id}}",
				Variables: map[string]interface{}{
					"id": "1",
				},
			},
			query:       "select * from table where id = '1'",
			expectedErr: false,
		},
		// While this does seem like it should throw error, it shouldn't because empty value is a valid value
		// for certain scenarios and should be treated as such.
		{
			name: "test query with variables and no value",
			postData: &model.DashboardVars{
				Query: "select * from table where id = {{.id}}",
				Variables: map[string]interface{}{
					"id": "",
				},
			},
			query:       "select * from table where id = ''",
			expectedErr: false,
		},
		{
			name: "query contains alter table",
			postData: &model.DashboardVars{
				Query: "ALTER TABLE signoz_table DELETE where true",
			},
			expectedErr: true,
			errMsg:      "operation alter table is not allowed",
		},
		{
			name: "query text produces template exec error",
			postData: &model.DashboardVars{
				Query: "SELECT durationNano from signoz_traces.signoz_index_v2 WHERE id = {{if .X}}1{{else}}2{{else}}3{{end}}",
			},
			expectedErr: true,
			errMsg:      "expected end; found {{else}}",
		},
		{
			name: "variables contain array",
			postData: &model.DashboardVars{
				Query: "SELECT operation FROM table WHERE serviceName IN {{.serviceName}}",
				Variables: map[string]interface{}{
					"serviceName": []string{"frontend", "route"},
				},
			},
			query: "SELECT operation FROM table WHERE serviceName IN ['frontend','route']",
		},
		{
			name: "query uses mixed types of variables",
			postData: &model.DashboardVars{
				Query: "SELECT body FROM table Where id = {{.id}} AND elapsed_time >= {{.elapsed_time}} AND serviceName IN {{.serviceName}}",
				Variables: map[string]interface{}{
					"serviceName":  []string{"frontend", "route"},
					"id":           "id",
					"elapsed_time": 1.24,
				},
			},
			query: "SELECT body FROM table Where id = 'id' AND elapsed_time >= 1.240000 AND serviceName IN ['frontend','route']",
		},
	}

	for _, tc := range testCases {
		t.Run(tc.name, func(t *testing.T) {
			var b bytes.Buffer
			err := json.NewEncoder(&b).Encode(tc.postData)
			if err != nil {
				t.Fatal(err)
			}

			req := httptest.NewRequest(http.MethodPost, "/api/v2/variables/query", &b)
			query, err := prepareQuery(req)

			if tc.expectedErr {
				if err == nil {
					t.Errorf("expected error, but got nil")
				}
				if !strings.Contains(err.Error(), tc.errMsg) {
					t.Errorf("expected error message contain: %s, but got: %s", tc.errMsg, err.Error())
				}
			} else {
				if err != nil {
					t.Errorf("expected no error, but got: %s", err.Error())
				}
				if query != tc.query {
					t.Errorf("expected query: %s, but got: %s", tc.query, query)
				}
			}
		})
	}
}

// POST /api/v2/settings/ttl previously accepted payloads that decode to a
// zero-value CustomRetentionTTLParams (e.g. the snake_case shape returned by
// GET, or defaultTTLDays <= 0) and wrote _retention_days DEFAULT 0 to
// ClickHouse, expiring new log rows immediately. The handler must reject
// these with 400 before the reader is ever called (the reader is nil here,
// so reaching it would panic).
func TestSetCustomRetentionTTLRejectsInvalidPayload(t *testing.T) {
	handler := &APIHandler{}

	testCases := []struct {
		name string
		body string
	}{
		{
			name: "snake_case payload from GET response shape",
			body: `{"type":"logs","default_ttl_days":15,"ttl_conditions":[]}`,
		},
		{
			name: "zero defaultTTLDays",
			body: `{"type":"logs","defaultTTLDays":0}`,
		},
		{
			name: "negative defaultTTLDays",
			body: `{"type":"logs","defaultTTLDays":-5}`,
		},
		{
			name: "missing type",
			body: `{"defaultTTLDays":15}`,
		},
		{
			name: "unsupported type",
			body: `{"type":"traces","defaultTTLDays":15}`,
		},
		{
			name: "unknown field",
			body: `{"type":"logs","defaultTTLDays":15,"unexpected":true}`,
		},
		{
			name: "trailing JSON",
			body: `{"type":"logs","defaultTTLDays":15}{"type":"logs","defaultTTLDays":30}`,
		},
		{
			name: "cold volume without duration",
			body: `{"type":"logs","defaultTTLDays":30,"coldStorageVolume":"s3"}`,
		},
		{
			name: "cold duration without volume",
			body: `{"type":"logs","defaultTTLDays":30,"coldStorageDurationDays":7}`,
		},
		{
			name: "cold duration not less than default",
			body: `{"type":"logs","defaultTTLDays":30,"coldStorageVolume":"s3","coldStorageDurationDays":30}`,
		},
		{
			name: "non-positive rule TTL",
			body: `{"type":"logs","defaultTTLDays":30,"ttlConditions":[{"conditions":[{"key":"service.name","values":["web"]}],"ttlDays":0}]}`,
		},
	}

	for _, tc := range testCases {
		t.Run(tc.name, func(t *testing.T) {
			req := httptest.NewRequest(http.MethodPost, "/api/v2/settings/ttl", strings.NewReader(tc.body))
			req = req.WithContext(authtypes.NewContextWithClaims(req.Context(), authtypes.Claims{OrgID: "test-org"}))
			w := httptest.NewRecorder()

			handler.setCustomRetentionTTL(w, req)

			if w.Code != http.StatusBadRequest {
				t.Errorf("expected status %d, got %d (body: %s)", http.StatusBadRequest, w.Code, w.Body.String())
			}
			if tc.name == "snake_case payload from GET response shape" && !strings.Contains(w.Body.String(), "default_ttl_days") {
				t.Errorf("expected error to name the unsupported field, got body: %s", w.Body.String())
			}
		})
	}
}

type fakeRetentionReader struct {
	interfaces.Reader
	err error
}

func (f *fakeRetentionReader) SetTTLV2(context.Context, string, *retentiontypes.CustomRetentionTTLParams) (*retentiontypes.CustomRetentionTTLResponse, error) {
	return nil, f.err
}

func TestSetCustomRetentionTTLPreservesConflictStatus(t *testing.T) {
	handler := &APIHandler{
		reader: &fakeRetentionReader{
			err: errors.Newf(errors.TypeAlreadyExists, errors.CodeAlreadyExists, "custom retention TTL is already running"),
		},
	}

	req := httptest.NewRequest(http.MethodPost, "/api/v2/settings/ttl", strings.NewReader(`{"type":"logs","defaultTTLDays":30}`))
	req = req.WithContext(authtypes.NewContextWithClaims(req.Context(), authtypes.Claims{OrgID: "test-org"}))
	w := httptest.NewRecorder()

	handler.setCustomRetentionTTL(w, req)

	if w.Code != http.StatusConflict {
		t.Errorf("expected status %d, got %d (body: %s)", http.StatusConflict, w.Code, w.Body.String())
	}
}
