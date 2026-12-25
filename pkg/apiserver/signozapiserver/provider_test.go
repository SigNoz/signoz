package signozapiserver

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/SigNoz/signoz/pkg/apiserver"
	"github.com/stretchr/testify/assert"
)

func TestWrapCompression(t *testing.T) {
	t.Parallel()

	testCases := []struct {
		name         string
		enabled      bool
		wantEncoding string
	}{
		{name: "Enabled_Compressed", enabled: true, wantEncoding: "gzip"},
		{name: "Disabled_Plain", enabled: false, wantEncoding: ""},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			t.Parallel()

			next := http.HandlerFunc(func(rw http.ResponseWriter, _ *http.Request) {
				rw.Header().Set("Content-Type", "application/json")
				_, _ = rw.Write([]byte(strings.Repeat(`{"status":"ok"}`, 200)))
			})

			req := httptest.NewRequest(http.MethodGet, "/api/v1/services", nil)
			req.Header.Set("Accept-Encoding", "gzip")
			rw := httptest.NewRecorder()
			wrapCompression(next, apiserver.Compression{Enabled: testCase.enabled}).ServeHTTP(rw, req)

			assert.Equal(t, http.StatusOK, rw.Code)
			assert.Equal(t, testCase.wantEncoding, rw.Header().Get("Content-Encoding"))
		})
	}
}
