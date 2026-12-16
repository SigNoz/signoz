package middleware

import (
	"net"
	"net/http"
	"net/http/httptest"
	"strconv"
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestCache(t *testing.T) {
	t.Parallel()

	age := 20 * 24 * time.Hour
	m := NewCache(age)

	listener, err := net.Listen("tcp", "localhost:0")
	require.NoError(t, err)

	server := &http.Server{
		Handler: m.Wrap(http.HandlerFunc(func(rw http.ResponseWriter, req *http.Request) {
			rw.WriteHeader(204)
		})),
	}

	go func() {
		_ = server.Serve(listener)
	}()
	t.Cleanup(func() { _ = server.Close() })

	client := &http.Client{Transport: &http.Transport{}}
	t.Cleanup(client.CloseIdleConnections)

	testCases := []struct {
		name string
		age  time.Duration
	}{
		{
			name: "Success",
			age:  age,
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			req, err := http.NewRequest("GET", "http://"+listener.Addr().String(), nil)
			require.NoError(t, err)

			res, err := client.Do(req)
			require.NoError(t, err)
			defer func() {
				require.NoError(t, res.Body.Close())
			}()

			actual := res.Header.Get("Cache-control")
			require.NoError(t, err)

			assert.Contains(t, actual, "max-age="+strconv.Itoa(int(age.Seconds())))
		})
	}
}

func TestCacheControl(t *testing.T) {
	t.Parallel()

	testCases := []struct {
		name     string
		cache    *Cache
		expected string
	}{
		{name: "NoCache", cache: NewCache(0), expected: "max-age=0,no-cache,private,must-revalidate"},
		{name: "Immutable", cache: NewImmutableCache(365 * 24 * time.Hour), expected: "public,max-age=31536000,immutable"},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			rw := httptest.NewRecorder()
			testCase.cache.Wrap(http.HandlerFunc(func(http.ResponseWriter, *http.Request) {})).ServeHTTP(rw, httptest.NewRequest(http.MethodGet, "/", nil))

			assert.Equal(t, testCase.expected, rw.Header().Get("Cache-Control"))
		})
	}
}

func TestImmutableCacheOnlyOnSuccess(t *testing.T) {
	t.Parallel()

	testCases := []struct {
		name     string
		status   int
		encoding string
		expected string
	}{
		{name: "OK", status: http.StatusOK, expected: "public,max-age=31536000,immutable"},
		{name: "OK_Gzip_Public", status: http.StatusOK, encoding: "gzip", expected: "public,max-age=31536000,immutable"},
		{name: "OK_Dcb_Private", status: http.StatusOK, encoding: "dcb", expected: "private,max-age=31536000,immutable"},
		{name: "OK_Dcz_Private", status: http.StatusOK, encoding: "dcz", expected: "private,max-age=31536000,immutable"},
		{name: "PartialContent", status: http.StatusPartialContent, expected: "public,max-age=31536000,immutable"},
		{name: "NotModified", status: http.StatusNotModified, expected: "public,max-age=31536000,immutable"},
		{name: "NotFound", status: http.StatusNotFound, expected: ""},
		{name: "NotAcceptable", status: http.StatusNotAcceptable, expected: ""},
		{name: "InternalServerError", status: http.StatusInternalServerError, expected: ""},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			rw := httptest.NewRecorder()
			NewImmutableCache(365*24*time.Hour).Wrap(http.HandlerFunc(func(rw http.ResponseWriter, _ *http.Request) {
				if testCase.encoding != "" {
					rw.Header().Set("Content-Encoding", testCase.encoding)
				}
				rw.WriteHeader(testCase.status)
			})).ServeHTTP(rw, httptest.NewRequest(http.MethodGet, "/", nil))

			assert.Equal(t, testCase.status, rw.Code)
			assert.Equal(t, testCase.expected, rw.Header().Get("Cache-Control"))
		})
	}
}

func TestNoCacheOnEveryStatus(t *testing.T) {
	t.Parallel()

	rw := httptest.NewRecorder()
	NewCache(0).Wrap(http.HandlerFunc(func(rw http.ResponseWriter, _ *http.Request) {
		rw.WriteHeader(http.StatusInternalServerError)
	})).ServeHTTP(rw, httptest.NewRequest(http.MethodGet, "/", nil))

	assert.Equal(t, "max-age=0,no-cache,private,must-revalidate", rw.Header().Get("Cache-Control"))
}
