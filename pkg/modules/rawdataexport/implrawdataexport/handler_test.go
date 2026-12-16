package implrawdataexport

import (
	"bytes"
	"encoding/csv"
	"encoding/json"
	"net/url"
	"strings"
	"testing"

	"github.com/SigNoz/signoz/pkg/http/binding"
	"github.com/SigNoz/signoz/pkg/types/exporttypes"
	qbtypes "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestExportRawDataFormatQueryParam_BindingDefaults(t *testing.T) {
	var params exporttypes.ExportRawDataFormatQueryParam
	err := binding.Query.BindQuery(url.Values{}, &params)
	assert.NoError(t, err)
	assert.Equal(t, "csv", params.Format)
}

func logQuery(limit int) qbtypes.QueryEnvelope {
	return qbtypes.QueryEnvelope{
		Type: qbtypes.QueryTypeBuilder,
		Spec: qbtypes.QueryBuilderQuery[qbtypes.LogAggregation]{Limit: limit},
	}
}

func auditLogQuery(limit, offset int) qbtypes.QueryEnvelope {
	return qbtypes.QueryEnvelope{
		Type: qbtypes.QueryTypeBuilder,
		Spec: qbtypes.QueryBuilderQuery[qbtypes.LogAggregation]{
			Signal: telemetrytypes.SignalLogs,
			Source: telemetrytypes.SourceAudit,
			Limit:  limit,
			Offset: offset,
		},
	}
}

func traceQuery(limit int) qbtypes.QueryEnvelope {
	return qbtypes.QueryEnvelope{
		Type: qbtypes.QueryTypeBuilder,
		Spec: qbtypes.QueryBuilderQuery[qbtypes.TraceAggregation]{Limit: limit},
	}
}

func traceOperatorQuery(limit int) qbtypes.QueryEnvelope {
	return qbtypes.QueryEnvelope{
		Type: qbtypes.QueryTypeTraceOperator,
		Spec: qbtypes.QueryBuilderTraceOperator{Limit: limit, Expression: "A"},
	}
}

func makeRequest(queries ...qbtypes.QueryEnvelope) qbtypes.QueryRangeRequest {
	return qbtypes.QueryRangeRequest{
		Start:          1000000000000,
		End:            1000003600000,
		RequestType:    qbtypes.RequestTypeRaw,
		CompositeQuery: qbtypes.CompositeQuery{Queries: queries},
	}
}

func TestValidateSpecForExport(t *testing.T) {
	tests := []struct {
		name          string
		req           qbtypes.QueryRangeRequest
		expectedError bool
	}{
		{
			name: "single log query",
			req:  makeRequest(logQuery(0)),
		},
		{
			name: "SingleAuditLogQuery_Valid",
			req:  makeRequest(auditLogQuery(0, 0)),
		},
		{
			name: "SingleAuditLogQuery_WithFilterAndSelectFields_Valid",
			req: makeRequest(qbtypes.QueryEnvelope{
				Type: qbtypes.QueryTypeBuilder,
				Spec: qbtypes.QueryBuilderQuery[qbtypes.LogAggregation]{
					Signal: telemetrytypes.SignalLogs,
					Source: telemetrytypes.SourceAudit,
					Filter: &qbtypes.Filter{Expression: "signoz.audit.verb = 'create'"},
					SelectFields: []telemetrytypes.TelemetryFieldKey{
						{Name: "event_name", FieldContext: telemetrytypes.FieldContextLog},
						{Name: "signoz.principal.email", FieldContext: telemetrytypes.FieldContextAttribute},
						{Name: "signoz.resource.kind", FieldContext: telemetrytypes.FieldContextResource},
					},
				},
			}),
		},
		{
			name: "single trace query",
			req:  makeRequest(traceQuery(0)),
		},
		{
			name: "trace operator alone",
			req:  makeRequest(traceOperatorQuery(0)),
		},
		{
			name:          "multiple queries without trace operator",
			req:           makeRequest(logQuery(0), traceQuery(0)),
			expectedError: true,
		},
		{
			name:          "MultipleQueries_AuditAndRegularLogWithoutTraceOperator_ReturnsError",
			req:           makeRequest(auditLogQuery(0, 0), logQuery(0)),
			expectedError: true,
		},
		{
			name:          "unsupported query type",
			req:           makeRequest(qbtypes.QueryEnvelope{Type: qbtypes.QueryTypeBuilder, Spec: qbtypes.QueryBuilderQuery[qbtypes.MetricAggregation]{}}),
			expectedError: true,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			err := validateSpecForExport(&tt.req)
			if tt.expectedError {
				assert.Error(t, err)
			} else {
				assert.NoError(t, err)
			}
		})
	}
}

func TestValidateAndApplyDefaultExportLimits(t *testing.T) {
	tests := []struct {
		name          string
		queries       []qbtypes.QueryEnvelope
		expectedError bool
		checkQueries  func(t *testing.T, queries []qbtypes.QueryEnvelope)
	}{
		{
			name:    "single log query, zero limit gets default",
			queries: makeRequest(logQuery(0)).CompositeQuery.Queries,
			checkQueries: func(t *testing.T, q []qbtypes.QueryEnvelope) {
				assert.Equal(t, DefaultExportRowCountLimit, q[0].GetLimit())
			},
		},
		{
			name:    "single log query, valid limit kept",
			queries: makeRequest(logQuery(1000)).CompositeQuery.Queries,
			checkQueries: func(t *testing.T, q []qbtypes.QueryEnvelope) {
				assert.Equal(t, 1000, q[0].GetLimit())
			},
		},
		{
			name:    "single log query, max limit kept",
			queries: makeRequest(logQuery(MaxExportRowCountLimit)).CompositeQuery.Queries,
			checkQueries: func(t *testing.T, q []qbtypes.QueryEnvelope) {
				assert.Equal(t, MaxExportRowCountLimit, q[0].GetLimit())
			},
		},
		{
			name:          "single log query, limit exceeds max",
			queries:       makeRequest(logQuery(MaxExportRowCountLimit + 1)).CompositeQuery.Queries,
			expectedError: true,
		},
		{
			name:          "single log query, negative limit",
			queries:       makeRequest(logQuery(-1)).CompositeQuery.Queries,
			expectedError: true,
		},
		{
			name:    "single trace query, zero limit gets default",
			queries: makeRequest(traceQuery(0)).CompositeQuery.Queries,
			checkQueries: func(t *testing.T, q []qbtypes.QueryEnvelope) {
				assert.Equal(t, DefaultExportRowCountLimit, q[0].GetLimit())
			},
		},
		{
			name:    "trace operator alone, zero limit gets default",
			queries: makeRequest(traceOperatorQuery(0)).CompositeQuery.Queries,
			checkQueries: func(t *testing.T, q []qbtypes.QueryEnvelope) {
				assert.Equal(t, DefaultExportRowCountLimit, q[0].GetLimit())
			},
		},
		{
			name:    "SingleAuditLogQuery_ZeroLimit_AppliesDefault",
			queries: makeRequest(auditLogQuery(0, 0)).CompositeQuery.Queries,
			checkQueries: func(t *testing.T, q []qbtypes.QueryEnvelope) {
				assert.Equal(t, DefaultExportRowCountLimit, q[0].GetLimit())
			},
		},
		{
			name:    "SingleAuditLogQuery_ValidLimitAndOffset_Kept",
			queries: makeRequest(auditLogQuery(2500, 5000)).CompositeQuery.Queries,
			checkQueries: func(t *testing.T, q []qbtypes.QueryEnvelope) {
				assert.Equal(t, 2500, q[0].GetLimit())
				assert.Equal(t, 5000, q[0].GetOffset())
			},
		},
		{
			name:          "SingleAuditLogQuery_NegativeOffset_ReturnsError",
			queries:       makeRequest(auditLogQuery(100, -1)).CompositeQuery.Queries,
			expectedError: true,
		},
		{
			name:          "SingleAuditLogQuery_LimitExceedsMax_ReturnsError",
			queries:       makeRequest(auditLogQuery(MaxExportRowCountLimit+1, 0)).CompositeQuery.Queries,
			expectedError: true,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			err := validateAndApplyDefaultExportLimits(tt.queries)
			if tt.expectedError {
				assert.Error(t, err)
			} else {
				assert.NoError(t, err)
				if tt.checkQueries != nil {
					tt.checkQueries(t, tt.queries)
				}
			}
		})
	}
}

func TestConstructCSVHeaderFromQueryResponse(t *testing.T) {
	data := map[string]any{
		"timestamp": 1640995200,
		"message":   "test message",
		"level":     "INFO",
		"id":        "test-id",
	}

	header := constructCSVHeaderFromQueryResponse(data)

	// Priority columns come first in order, then the rest alphabetically.
	assert.Equal(t, []string{"timestamp", "id", "level", "message"}, header)
}

func TestConstructCSVRecordFromQueryResponse(t *testing.T) {
	data := map[string]any{
		"timestamp": 1640995200,
		"message":   "test message",
		"level":     "INFO",
		"id":        "test-id",
	}

	headerToIndexMapping := map[string]int{
		"timestamp": 0,
		"message":   1,
		"level":     2,
		"id":        3,
	}

	record := constructCSVRecordFromQueryResponse(data, headerToIndexMapping)

	assert.Equal(t, 4, len(record))
	assert.Equal(t, "1640995200", record[0])
	assert.Equal(t, "test message", record[1])
	assert.Equal(t, "INFO", record[2])
	assert.Equal(t, "test-id", record[3])
}

func sampleAuditRow() *qbtypes.RawRow {
	return &qbtypes.RawRow{
		Data: map[string]any{
			"timestamp":       uint64(1700000000000000000),
			"id":              "audit-row-001",
			"event_name":      "signoz.audit.create",
			"severity_text":   "INFO",
			"severity_number": uint8(9),
			"trace_id":        "trace-001",
			"span_id":         "span-001",
			"trace_flags":     uint32(1),
			"body": map[string]any{
				"message": "alice@acme.com (user-001) created dashboard (dash-001)",
			},
			"attributes": map[string]any{
				"signoz.principal.id":    "user-001",
				"signoz.principal.email": "alice@acme.com",
				"signoz.audit.verb":      "create",
				"signoz.audit.outcome":   "success",
			},
			"resource": map[string]any{
				"attributes": map[string]any{
					"service.name":         "signoz",
					"signoz.resource.kind": "dashboard",
					"signoz.resource.id":   "dash-001",
				},
			},
			"scope": map[string]any{
				"name":    "signoz.audit",
				"version": "1.0.0",
			},
		},
	}
}

func TestExportRawDataCSV_AuditRowIncludesAllAttributes(t *testing.T) {
	h := &handler{}
	rowChan := make(chan *qbtypes.RawRow, 1)
	errChan := make(chan error, 1)
	rowChan <- sampleAuditRow()
	close(rowChan)

	var buf bytes.Buffer
	csvWriter := csv.NewWriter(&buf)
	isComplete, err := h.exportRawDataCSV(rowChan, errChan, csvWriter)
	require.NoError(t, err)
	assert.True(t, isComplete)
	csvWriter.Flush()
	require.NoError(t, csvWriter.Error())

	records, err := csv.NewReader(&buf).ReadAll()
	require.NoError(t, err)
	require.Len(t, records, 2)

	header := records[0]
	assert.Equal(t, "timestamp", header[0])
	assert.Equal(t, "id", header[1])

	rowByCol := make(map[string]string, len(header))
	for i, col := range header {
		rowByCol[col] = records[1][i]
	}

	assert.Equal(t, "audit-row-001", rowByCol["id"])
	assert.Equal(t, "signoz.audit.create", rowByCol["event_name"])

	var attrs map[string]any
	require.NoError(t, json.Unmarshal([]byte(rowByCol["attributes"]), &attrs))
	assert.Equal(t, "alice@acme.com", attrs["signoz.principal.email"])
	assert.Equal(t, "create", attrs["signoz.audit.verb"])
	assert.Equal(t, "success", attrs["signoz.audit.outcome"])

	var res map[string]any
	require.NoError(t, json.Unmarshal([]byte(rowByCol["resource"]), &res))
	resAttrs, ok := res["attributes"].(map[string]any)
	require.True(t, ok)
	assert.Equal(t, "dashboard", resAttrs["signoz.resource.kind"])
	assert.Equal(t, "dash-001", resAttrs["signoz.resource.id"])

	var body map[string]any
	require.NoError(t, json.Unmarshal([]byte(rowByCol["body"]), &body))
	assert.Equal(t, "alice@acme.com (user-001) created dashboard (dash-001)", body["message"])
}

func TestExportRawDataJSONL_AuditRowIncludesAllAttributes(t *testing.T) {
	h := &handler{}
	rowChan := make(chan *qbtypes.RawRow, 1)
	errChan := make(chan error, 1)
	rowChan <- sampleAuditRow()
	close(rowChan)

	var buf bytes.Buffer
	isComplete, err := h.exportRawDataJSONL(rowChan, errChan, &buf)
	require.NoError(t, err)
	assert.True(t, isComplete)

	lines := strings.Split(strings.TrimSpace(buf.String()), "\n")
	require.Len(t, lines, 1)

	var row map[string]any
	require.NoError(t, json.Unmarshal([]byte(lines[0]), &row))
	assert.Equal(t, "audit-row-001", row["id"])
	assert.Equal(t, "signoz.audit.create", row["event_name"])

	attrs, ok := row["attributes"].(map[string]any)
	require.True(t, ok)
	assert.Equal(t, "alice@acme.com", attrs["signoz.principal.email"])
	assert.Equal(t, "create", attrs["signoz.audit.verb"])

	res, ok := row["resource"].(map[string]any)
	require.True(t, ok)
	resAttrs, ok := res["attributes"].(map[string]any)
	require.True(t, ok)
	assert.Equal(t, "dashboard", resAttrs["signoz.resource.kind"])
}

func TestAuditQuery_UseDefaultOrderBy(t *testing.T) {
	req := makeRequest(auditLogQuery(0, 0))
	req.UseDefaultOrderBy()

	order := req.CompositeQuery.Queries[0].GetOrder()
	require.Len(t, order, 2)
	assert.Equal(t, "timestamp", order[0].Key.Name)
	assert.Equal(t, qbtypes.OrderDirectionDesc, order[0].Direction)
	assert.Equal(t, "id", order[1].Key.Name)
	assert.Equal(t, qbtypes.OrderDirectionDesc, order[1].Direction)
}
