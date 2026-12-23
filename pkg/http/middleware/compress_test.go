package middleware

import (
	"bufio"
	"compress/gzip"
	"context"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"strconv"
	"strings"
	"testing"
	"time"

	"github.com/klauspost/compress/zstd"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"golang.org/x/sync/errgroup"
)

func compressedRequest(t *testing.T, handler http.HandlerFunc, header http.Header) *http.Response {
	t.Helper()
	server := httptest.NewServer(NewCompress().Wrap(handler))
	t.Cleanup(server.Close)

	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	t.Cleanup(cancel)
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, server.URL, nil)
	require.NoError(t, err)
	req.Header = header

	res, err := server.Client().Do(req)
	require.NoError(t, err)
	t.Cleanup(func() { _ = res.Body.Close() })
	return res
}

func decoder(t *testing.T, encoding string, body io.Reader) io.Reader {
	t.Helper()
	switch encoding {
	case "zstd":
		reader, err := zstd.NewReader(body, zstd.WithDecoderConcurrency(1))
		require.NoError(t, err)
		t.Cleanup(reader.Close)
		return reader
	case "gzip":
		reader, err := gzip.NewReader(body)
		require.NoError(t, err)
		return reader
	default:
		return body
	}
}

func TestCompressEncoding(t *testing.T) {
	large := strings.Repeat(`{"status":"success"}`, 1000)

	testCases := []struct {
		name     string
		header   http.Header
		body     string
		expected string
	}{
		{name: "Browser_Zstd", header: http.Header{"Accept-Encoding": {"gzip, deflate, br, zstd"}}, body: large, expected: "zstd"},
		{name: "GzipOnly_Gzip", header: http.Header{"Accept-Encoding": {"gzip, deflate"}}, body: large, expected: "gzip"},
		{name: "Identity_Plain", header: http.Header{"Accept-Encoding": {"identity"}}, body: large},
		{name: "SmallBody_Plain", header: http.Header{"Accept-Encoding": {"gzip"}}, body: "ok"},
		{name: "Upgrade_Plain", header: http.Header{"Accept-Encoding": {"gzip"}, "Upgrade": {"websocket"}}, body: large},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			res := compressedRequest(t, func(rw http.ResponseWriter, _ *http.Request) {
				rw.Header().Set("Content-Type", "application/json")
				rw.WriteHeader(http.StatusAccepted)
				_, _ = io.WriteString(rw, testCase.body)
			}, testCase.header)

			assert.Equal(t, http.StatusAccepted, res.StatusCode)
			assert.Equal(t, testCase.expected, res.Header.Get("Content-Encoding"))
			body, err := io.ReadAll(decoder(t, testCase.expected, res.Body))
			require.NoError(t, err)
			assert.Equal(t, testCase.body, string(body))
		})
	}
}

func TestCompressStreamsFlushedEvents(t *testing.T) {
	for _, encoding := range []string{"zstd", "gzip"} {
		t.Run(encoding, func(t *testing.T) {
			received := make(chan struct{})
			res := compressedRequest(t, func(rw http.ResponseWriter, req *http.Request) {
				rw.Header().Set("Content-Type", "text/event-stream")
				for _, event := range []string{": connected\n", "data: 1\n"} {
					_, _ = io.WriteString(rw, event)
					rw.(http.Flusher).Flush()
					select {
					case <-received:
					case <-req.Context().Done():
						return
					}
				}
			}, http.Header{"Accept-Encoding": {encoding}})

			assert.Equal(t, encoding, res.Header.Get("Content-Encoding"))
			reader := bufio.NewReader(decoder(t, encoding, res.Body))
			for _, expected := range []string{": connected\n", "data: 1\n"} {
				line, err := reader.ReadString('\n')
				require.NoError(t, err)
				assert.Equal(t, expected, line)
				received <- struct{}{}
			}
		})
	}
}

func TestCompress_ConcurrentLargeResponses(t *testing.T) {
	bodies := make([]string, 16)
	for i := range bodies {
		bodies[i] = strings.Repeat(fmt.Sprintf(`{"timestamp":%d,"value":%d}`, i, i*i), 100_000)
	}

	server := httptest.NewServer(NewCompress().Wrap(http.HandlerFunc(func(rw http.ResponseWriter, req *http.Request) {
		i, _ := strconv.Atoi(req.URL.Query().Get("body"))
		rw.Header().Set("Content-Type", "application/json")
		// two writes, as a response comes in parts
		_, _ = io.WriteString(rw, bodies[i][:10])
		_, _ = io.WriteString(rw, bodies[i][10:])
	})))
	t.Cleanup(server.Close)

	for _, encoding := range []string{"zstd", "gzip"} {
		t.Run(encoding, func(t *testing.T) {
			var group errgroup.Group
			for i := range bodies {
				group.Go(func() error {
					req, err := http.NewRequest(http.MethodGet, server.URL+"?body="+strconv.Itoa(i), nil)
					if err != nil {
						return err
					}
					req.Header.Set("Accept-Encoding", encoding)
					res, err := server.Client().Do(req)
					if err != nil {
						return err
					}
					defer func() { _ = res.Body.Close() }()

					assert.Equal(t, encoding, res.Header.Get("Content-Encoding"))
					body, err := io.ReadAll(decoder(t, encoding, res.Body))
					assert.True(t, bodies[i] == string(body), "body %d differs", i)
					return err
				})
			}
			require.NoError(t, group.Wait())
		})
	}
}
