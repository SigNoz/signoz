package querier

import (
	"context"
	"net/http"
	"net/http/httptest"
	"runtime"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	cmock "github.com/SigNoz/clickhouse-go-mock"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/flagger/flaggertest"
	"github.com/SigNoz/signoz/pkg/instrumentation/instrumentationtest"
	"github.com/SigNoz/signoz/pkg/telemetrystore"
	"github.com/SigNoz/signoz/pkg/telemetrystore/telemetrystoretest"
	"github.com/SigNoz/signoz/pkg/types/authtypes"
	qbtypes "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes/telemetrytypestest"
	"github.com/SigNoz/signoz/pkg/valuer"
)

type mockLogStmtBuilder struct {
	mu       sync.Mutex
	calls    int
	lastVars []map[string]qbtypes.VariableItem
	err      error
}

func (m *mockLogStmtBuilder) Build(_ context.Context, _ valuer.UUID, _, _ uint64, _ qbtypes.RequestType, _ qbtypes.QueryBuilderQuery[qbtypes.LogAggregation], vars map[string]qbtypes.VariableItem) (*qbtypes.Statement, error) {
	m.mu.Lock()
	m.calls++
	copied := make(map[string]qbtypes.VariableItem, len(vars))
	for k, v := range vars {
		copied[k] = v
	}
	m.lastVars = append(m.lastVars, copied)
	err := m.err
	m.mu.Unlock()
	if err != nil {
		return nil, err
	}
	return &qbtypes.Statement{
		Query: "SELECT timestamp, id, body FROM signoz_logs",
	}, nil
}

func (m *mockLogStmtBuilder) callCount() int {
	m.mu.Lock()
	defer m.mu.Unlock()
	return m.calls
}

func (m *mockLogStmtBuilder) varsAt(idx int) map[string]qbtypes.VariableItem {
	m.mu.Lock()
	defer m.mu.Unlock()
	return m.lastVars[idx]
}

func newRawStreamTestRequest() *qbtypes.QueryRangeRequest {
	return &qbtypes.QueryRangeRequest{
		RequestType: qbtypes.RequestTypeRawStream,
		CompositeQuery: qbtypes.CompositeQuery{
			Queries: []qbtypes.QueryEnvelope{
				{
					Type: qbtypes.QueryTypeBuilder,
					Spec: qbtypes.QueryBuilderQuery[qbtypes.LogAggregation]{
						Signal: telemetrytypes.SignalLogs,
						Name:   "raw_stream",
					},
				},
			},
		},
	}
}

func newTestQuerierForRawStream(t *testing.T, store telemetrystore.TelemetryStore, logBuilder qbtypes.StatementBuilder[qbtypes.LogAggregation]) *querier {
	t.Helper()
	return &querier{
		logger:               instrumentationtest.New().Logger(),
		fl:                   flaggertest.New(t),
		telemetryStore:       store,
		metadataStore:        telemetrytypestest.NewMockMetadataStore(),
		logStmtBuilder:       logBuilder,
		liveDataRefresh:      5 * time.Millisecond,
		maxConcurrentQueries: DefaultMaxConcurrentQueries,
	}
}

func TestQueryRawStream_NoGoroutineLeakOnCancel(t *testing.T) {
	telemetryStore := telemetrystoretest.New(telemetrystore.Config{}, &queryMatcherAny{})
	cols := []cmock.ColumnType{
		{Name: "timestamp", Type: "DateTime"},
		{Name: "id", Type: "String"},
		{Name: "body", Type: "String"},
	}
	for range 100 {
		telemetryStore.Mock().
			ExpectQuery("SELECT timestamp, id, body FROM signoz_logs").
			WillReturnRows(cmock.NewRows(cols, [][]any{}))
	}

	logBuilder := &mockLogStmtBuilder{}
	q := newTestQuerierForRawStream(t, telemetryStore, logBuilder)

	// Allow any background runtime goroutines to settle before taking baseline.
	runtime.Gosched()
	time.Sleep(20 * time.Millisecond)
	baseline := runtime.NumGoroutine()

	const iterations = 5
	for i := range iterations {
		ctx, cancel := context.WithCancel(context.Background())
		client := &qbtypes.RawStream{
			Name:  "test-client",
			Logs:  make(chan *qbtypes.RawRow, 10),
			Done:  make(chan *bool, 1),
			Error: make(chan error, 1),
		}

		doneCh := make(chan struct{})
		prevCalls := logBuilder.callCount()
		go func() {
			defer close(doneCh)
			q.QueryRawStream(ctx, valuer.GenerateUUID(), newRawStreamTestRequest(), client)
		}()

		require.Eventually(t, func() bool {
			return logBuilder.callCount() >= prevCalls+2
		}, 2*time.Second, 5*time.Millisecond, "iteration %d should poll at least twice", i)

		cancel()

		select {
		case done := <-client.Done:
			require.NotNil(t, done)
			assert.True(t, *done)
		case err := <-client.Error:
			t.Fatalf("iteration %d unexpected error on client.Error: %v", i, err)
		case <-time.After(2 * time.Second):
			t.Fatalf("iteration %d timed out waiting for client.Done", i)
		}

		select {
		case <-doneCh:
		case <-time.After(2 * time.Second):
			t.Fatalf("iteration %d timed out waiting for QueryRawStream exit", i)
		}
	}

	// Measure outside testify's Eventually because testify spawns a polling goroutine per tick.
	deadline := time.Now().Add(2 * time.Second)
	for time.Now().Before(deadline) {
		runtime.GC()
		if runtime.NumGoroutine() <= baseline {
			return
		}
		time.Sleep(10 * time.Millisecond)
	}
	t.Fatalf("expected no leaked goroutines after stream cancellations (baseline=%d, current=%d)", baseline, runtime.NumGoroutine())
}

func TestQueryRawStream_ValidationErrors(t *testing.T) {
	q := newTestQuerierForRawStream(t, nil, &mockLogStmtBuilder{})

	testCases := []struct {
		name string
		req  *qbtypes.QueryRangeRequest
	}{
		{
			name: "nil request",
			req:  nil,
		},
		{
			name: "empty queries",
			req: &qbtypes.QueryRangeRequest{
				RequestType:    qbtypes.RequestTypeRawStream,
				CompositeQuery: qbtypes.CompositeQuery{},
			},
		},
		{
			name: "non-log builder spec",
			req: &qbtypes.QueryRangeRequest{
				RequestType: qbtypes.RequestTypeRawStream,
				CompositeQuery: qbtypes.CompositeQuery{
					Queries: []qbtypes.QueryEnvelope{{
						Type: qbtypes.QueryTypeBuilder,
						Spec: qbtypes.QueryBuilderQuery[qbtypes.TraceAggregation]{
							Signal: telemetrytypes.SignalTraces,
							Name:   "A",
						},
					}},
				},
			},
		},
		{
			name: "unsupported query type",
			req: &qbtypes.QueryRangeRequest{
				RequestType: qbtypes.RequestTypeRawStream,
				CompositeQuery: qbtypes.CompositeQuery{
					Queries: []qbtypes.QueryEnvelope{{
						Type: qbtypes.QueryTypeClickHouseSQL,
						Spec: qbtypes.ClickHouseQuery{Name: "A"},
					}},
				},
			},
		},
	}

	for _, tc := range testCases {
		t.Run(tc.name, func(t *testing.T) {
			client := &qbtypes.RawStream{
				Logs:  make(chan *qbtypes.RawRow, 1),
				Done:  make(chan *bool, 1),
				Error: make(chan error, 1),
			}
			q.QueryRawStream(context.Background(), valuer.GenerateUUID(), tc.req, client)

			select {
			case err := <-client.Error:
				require.Error(t, err)
				assert.True(t, errors.Ast(err, errors.TypeInvalidInput))
			default:
				t.Fatal("expected validation error on client.Error")
			}
		})
	}
}

func TestQueryRawStream_DoesNotBlockWhenClientAbandons(t *testing.T) {
	t.Run("full logs channel and unread Done on cancel", func(t *testing.T) {
		telemetryStore := telemetrystoretest.New(telemetrystore.Config{}, &queryMatcherAny{})
		cols := []cmock.ColumnType{
			{Name: "timestamp", Type: "DateTime"},
			{Name: "id", Type: "String"},
		}
		now := time.Now()
		telemetryStore.Mock().
			ExpectQuery("SELECT timestamp, id, body FROM signoz_logs").
			WillReturnRows(cmock.NewRows(cols, [][]any{
				{now, "id-2"},
				{now.Add(-time.Second), "id-1"},
			}))

		q := newTestQuerierForRawStream(t, telemetryStore, &mockLogStmtBuilder{})
		ctx, cancel := context.WithCancel(context.Background())

		// Logs buffer of 1 fills on the first emitted row; Done and Error are unbuffered and unread.
		client := &qbtypes.RawStream{
			Logs:  make(chan *qbtypes.RawRow, 1),
			Done:  make(chan *bool),
			Error: make(chan error),
		}

		doneCh := make(chan struct{})
		go func() {
			defer close(doneCh)
			q.QueryRawStream(ctx, valuer.GenerateUUID(), newRawStreamTestRequest(), client)
		}()

		require.Eventually(t, func() bool {
			return len(client.Logs) == 1
		}, time.Second, 5*time.Millisecond)

		cancel()

		select {
		case <-doneCh:
		case <-time.After(2 * time.Second):
			t.Fatal("QueryRawStream blocked after client stopped reading")
		}
	})

	t.Run("query error with canceled context and unread unbuffered Error", func(t *testing.T) {
		ctx, cancel := context.WithCancel(context.Background())
		logBuilder := &mockLogStmtBuilder{
			err: errors.NewInternalf(errors.CodeInternal, "boom"),
		}
		q := newTestQuerierForRawStream(t, nil, logBuilder)

		client := &qbtypes.RawStream{
			Logs:  make(chan *qbtypes.RawRow, 1),
			Done:  make(chan *bool),
			Error: make(chan error),
		}

		cancel()
		doneCh := make(chan struct{})
		go func() {
			defer close(doneCh)
			q.QueryRawStream(ctx, valuer.GenerateUUID(), newRawStreamTestRequest(), client)
		}()

		select {
		case <-doneCh:
		case <-time.After(2 * time.Second):
			t.Fatal("QueryRawStream blocked sending error on canceled context")
		}
	})
}

func TestQueryRawStream_StreamsRowsOldestFirstAndAdvancesID(t *testing.T) {
	telemetryStore := telemetrystoretest.New(telemetrystore.Config{}, &queryMatcherAny{})
	cols := []cmock.ColumnType{
		{Name: "timestamp", Type: "DateTime"},
		{Name: "id", Type: "String"},
		{Name: "body", Type: "String"},
	}
	t1 := time.Unix(1700000001, 0)
	t2 := time.Unix(1700000002, 0)

	// Poll 1: DESC order from DB (newest at index 0).
	telemetryStore.Mock().
		ExpectQuery("SELECT timestamp, id, body FROM signoz_logs").
		WillReturnRows(cmock.NewRows(cols, [][]any{
			{t2, "id-2", "second"},
			{t1, "id-1", "first"},
		}))
	// Poll 2+: row without string id should not panic.
	colsNoID := []cmock.ColumnType{
		{Name: "timestamp", Type: "DateTime"},
		{Name: "body", Type: "String"},
	}
	for range 20 {
		telemetryStore.Mock().
			ExpectQuery("SELECT timestamp, id, body FROM signoz_logs").
			WillReturnRows(cmock.NewRows(colsNoID, [][]any{
				{t2.Add(time.Second), "third-no-id"},
			}))
	}

	logBuilder := &mockLogStmtBuilder{}
	q := newTestQuerierForRawStream(t, telemetryStore, logBuilder)

	ctx, cancel := context.WithCancel(context.Background())
	client := &qbtypes.RawStream{
		Logs:  make(chan *qbtypes.RawRow, 16),
		Done:  make(chan *bool, 1),
		Error: make(chan error, 1),
	}

	doneCh := make(chan struct{})
	go func() {
		defer close(doneCh)
		q.QueryRawStream(ctx, valuer.GenerateUUID(), newRawStreamTestRequest(), client)
	}()

	require.Eventually(t, func() bool {
		return logBuilder.callCount() >= 2 && len(client.Logs) >= 3
	}, 2*time.Second, 5*time.Millisecond)

	cancel()
	<-doneCh

	row1 := <-client.Logs
	row2 := <-client.Logs
	row3 := <-client.Logs
	assert.Equal(t, "id-1", row1.Data["id"])
	assert.Equal(t, "id-2", row2.Data["id"])
	assert.Equal(t, "third-no-id", row3.Data["body"])

	assert.Equal(t, "", logBuilder.varsAt(0)["id"].Value)
	assert.Equal(t, "id-2", logBuilder.varsAt(1)["id"].Value)
}

type nonFlusherRecorder struct {
	header http.Header
	code   int
	body   []byte
}

func (r *nonFlusherRecorder) Header() http.Header { return r.header }
func (r *nonFlusherRecorder) Write(b []byte) (int, error) {
	r.body = append(r.body, b...)
	return len(b), nil
}
func (r *nonFlusherRecorder) WriteHeader(statusCode int) { r.code = statusCode }

type stubQuerier struct {
	Querier
	queryRawStream func(ctx context.Context, orgID valuer.UUID, req *qbtypes.QueryRangeRequest, client *qbtypes.RawStream)
}

func (s *stubQuerier) QueryRawStream(ctx context.Context, orgID valuer.UUID, req *qbtypes.QueryRangeRequest, client *qbtypes.RawStream) {
	s.queryRawStream(ctx, orgID, req, client)
}

func TestHandlerQueryRawStream_NonFlusherAndEarlyExitCancelsContext(t *testing.T) {
	t.Run("returns unsupported before WriteHeader 200 when flusher missing", func(t *testing.T) {
		h := NewHandler(instrumentationtest.New().ToProviderSettings(), &stubQuerier{}, nil)
		req := httptest.NewRequest(http.MethodGet, "/api/v3/logs/livetail", nil)
		req = req.WithContext(authtypes.NewContextWithClaims(req.Context(), authtypes.Claims{
			OrgID: valuer.GenerateUUID().StringValue(),
		}))
		rw := &nonFlusherRecorder{header: make(http.Header)}

		h.QueryRawStream(rw, req)
		assert.NotEqual(t, http.StatusOK, rw.code)
	})

	t.Run("cancels querier context on early JSON encode failure without deadlock", func(t *testing.T) {
		var canceled atomic.Bool
		querierExited := make(chan struct{})

		h := NewHandler(instrumentationtest.New().ToProviderSettings(), &stubQuerier{
			queryRawStream: func(ctx context.Context, _ valuer.UUID, _ *qbtypes.QueryRangeRequest, client *qbtypes.RawStream) {
				defer close(querierExited)
				// A func value cannot be JSON-marshaled, causing Encode in handler.QueryRawStream to fail and return early.
				client.Logs <- &qbtypes.RawRow{
					Timestamp: time.Now(),
					Data:      map[string]any{"bad": func() {}},
				}
				<-ctx.Done()
				canceled.Store(true)
				done := true
				client.Done <- &done
			},
		}, nil)

		req := httptest.NewRequest(http.MethodGet, "/api/v3/logs/livetail", nil)
		req = req.WithContext(authtypes.NewContextWithClaims(req.Context(), authtypes.Claims{
			OrgID: valuer.GenerateUUID().StringValue(),
		}))
		rw := httptest.NewRecorder()

		h.QueryRawStream(rw, req)
		assert.Equal(t, http.StatusOK, rw.Code)
		assert.Contains(t, rw.Body.String(), "event: error")

		select {
		case <-querierExited:
		case <-time.After(2 * time.Second):
			t.Fatal("querier goroutine did not observe context cancellation after handler returned")
		}
		assert.True(t, canceled.Load())
	})
}
