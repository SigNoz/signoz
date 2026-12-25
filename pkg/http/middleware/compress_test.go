package middleware

import (
	"bufio"
	"bytes"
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
			defer func() { _ = res.Body.Close() }()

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
				rw.Header().Set("Content-Type", "application/x-ndjson")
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
			defer func() { _ = res.Body.Close() }()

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

func gzipPayload(t *testing.T, payload []byte) []byte {
	t.Helper()

	var buf bytes.Buffer
	writer := gzip.NewWriter(&buf)
	_, err := writer.Write(payload)
	require.NoError(t, err)
	require.NoError(t, writer.Close())

	return buf.Bytes()
}

func gunzipLayers(t *testing.T, body []byte) (int, []byte) {
	t.Helper()

	layers := 0
	for len(body) > 2 && body[0] == 0x1f && body[1] == 0x8b {
		reader, err := gzip.NewReader(bytes.NewReader(body))
		require.NoError(t, err)
		body, err = io.ReadAll(reader)
		require.NoError(t, err)
		layers++
	}

	return layers, body
}

func newCompressClient() *http.Client {
	return &http.Client{Transport: &http.Transport{DisableCompression: true}}
}

func TestCompress(t *testing.T) {
	t.Parallel()

	large := []byte(strings.Repeat(`{"status":"ok","value":12345}`, 200))
	small := []byte(`{"status":"ok"}`)

	testCases := []struct {
		name           string
		accept         string
		acceptEncoding string
		contentType    string
		contentRange   string
		status         int
		payload        []byte
		encoded        bool
		wantEncoding   string
		wantLayers     int
	}{
		{
			name:           "JSON_AcceptsGzip_Compressed",
			acceptEncoding: "gzip",
			contentType:    "application/json",
			status:         http.StatusOK,
			payload:        large,
			wantEncoding:   "gzip",
			wantLayers:     1,
		},
		{
			name:         "JSON_NoAcceptEncoding_Plain",
			contentType:  "application/json",
			status:       http.StatusOK,
			payload:      large,
			wantEncoding: "",
			wantLayers:   0,
		},
		{
			name:           "JSON_Small_Plain",
			acceptEncoding: "gzip",
			contentType:    "application/json",
			status:         http.StatusOK,
			payload:        small,
			wantEncoding:   "",
			wantLayers:     0,
		},
		{
			name:           "AlreadyEncoded_NotCompressedAgain",
			acceptEncoding: "gzip",
			contentType:    "text/javascript",
			status:         http.StatusOK,
			payload:        large,
			encoded:        true,
			wantEncoding:   "gzip",
			wantLayers:     1,
		},
		{
			name:           "PNG_Plain",
			acceptEncoding: "gzip",
			contentType:    "image/png",
			status:         http.StatusOK,
			payload:        large,
			wantEncoding:   "",
			wantLayers:     0,
		},
		{
			name:           "WOFF2_Plain",
			acceptEncoding: "gzip",
			contentType:    "font/woff2",
			status:         http.StatusOK,
			payload:        large,
			wantEncoding:   "",
			wantLayers:     0,
		},
		{
			name:           "SVG_Compressed",
			acceptEncoding: "gzip",
			contentType:    "image/svg+xml",
			status:         http.StatusOK,
			payload:        large,
			wantEncoding:   "gzip",
			wantLayers:     1,
		},
		{
			name:           "JSON_AcceptsJSON_Compressed",
			accept:         "application/json, text/plain, */*",
			acceptEncoding: "gzip",
			contentType:    "application/json",
			status:         http.StatusOK,
			payload:        large,
			wantEncoding:   "gzip",
			wantLayers:     1,
		},
		{
			name:           "EventStream_AcceptsEventStream_Plain",
			accept:         "text/event-stream",
			acceptEncoding: "gzip",
			contentType:    "text/event-stream",
			status:         http.StatusOK,
			payload:        large,
			wantEncoding:   "",
			wantLayers:     0,
		},
		{
			name:           "EventStream_NoAccept_Plain",
			acceptEncoding: "gzip",
			contentType:    "text/event-stream; charset=utf-8",
			status:         http.StatusOK,
			payload:        large,
			wantEncoding:   "",
			wantLayers:     0,
		},
		{
			name:           "PartialContent_Plain",
			acceptEncoding: "gzip",
			contentType:    "application/json",
			contentRange:   "bytes 0-5999/9000",
			status:         http.StatusPartialContent,
			payload:        large,
			wantEncoding:   "",
			wantLayers:     0,
		},
		{
			name:           "PartialContent_MultipleRanges_Plain",
			acceptEncoding: "gzip",
			contentType:    "multipart/byteranges; boundary=THIS_STRING_SEPARATES",
			status:         http.StatusPartialContent,
			payload:        large,
			wantEncoding:   "",
			wantLayers:     0,
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			t.Parallel()

			compress := NewCompress()

			wire := testCase.payload
			if testCase.encoded {
				wire = gzipPayload(t, testCase.payload)
			}

			seen := make(chan string, 1)
			server := httptest.NewServer(compress.Wrap(http.HandlerFunc(func(rw http.ResponseWriter, req *http.Request) {
				seen <- req.Header.Get("Accept-Encoding")
				rw.Header().Set("Content-Type", testCase.contentType)
				if testCase.encoded {
					rw.Header().Set("Content-Encoding", "gzip")
				}
				if testCase.contentRange != "" {
					rw.Header().Set("Content-Range", testCase.contentRange)
				}
				rw.WriteHeader(testCase.status)
				_, _ = rw.Write(wire)
			})))
			t.Cleanup(server.Close)

			req, err := http.NewRequest(http.MethodGet, server.URL, nil)
			require.NoError(t, err)
			if testCase.accept != "" {
				req.Header.Set("Accept", testCase.accept)
			}
			if testCase.acceptEncoding != "" {
				req.Header.Set("Accept-Encoding", testCase.acceptEncoding)
			}

			res, err := newCompressClient().Do(req)
			require.NoError(t, err)
			defer func() { _ = res.Body.Close() }()

			body, err := io.ReadAll(res.Body)
			require.NoError(t, err)

			assert.Equal(t, testCase.status, res.StatusCode)
			assert.Equal(t, testCase.wantEncoding, res.Header.Get("Content-Encoding"))
			assert.Equal(t, testCase.acceptEncoding, <-seen)

			layers, plain := gunzipLayers(t, body)
			assert.Equal(t, testCase.wantLayers, layers)
			assert.Equal(t, testCase.payload, plain)
		})
	}
}

func TestCompressFlushesStream(t *testing.T) {
	t.Parallel()

	compress := NewCompress()

	release := make(chan struct{})
	server := httptest.NewServer(compress.Wrap(http.HandlerFunc(func(rw http.ResponseWriter, req *http.Request) {
		rw.Header().Set("Content-Type", "application/x-ndjson")
		_, _ = rw.Write([]byte("data: first\n\n"))
		rw.(http.Flusher).Flush()

		select {
		case <-release:
		case <-req.Context().Done():
			return
		}

		_, _ = rw.Write([]byte("data: second\n\n"))
	})))
	t.Cleanup(server.Close)

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	req, err := http.NewRequestWithContext(ctx, http.MethodGet, server.URL, nil)
	require.NoError(t, err)
	req.Header.Set("Accept-Encoding", "gzip")

	res, err := newCompressClient().Do(req)
	require.NoError(t, err)
	defer func() { _ = res.Body.Close() }()
	require.Equal(t, "gzip", res.Header.Get("Content-Encoding"))

	reader, err := gzip.NewReader(res.Body)
	require.NoError(t, err)
	lines := bufio.NewReader(reader)

	line, err := lines.ReadString('\n')
	require.NoError(t, err, "first event was not flushed before the handler finished")
	assert.Equal(t, "data: first\n", line)

	close(release)
	rest, err := io.ReadAll(lines)
	require.NoError(t, err)
	assert.Equal(t, "\ndata: second\n\n", string(rest))
}

func TestCompressEventStreamSendsHeaders(t *testing.T) {
	t.Parallel()

	testCases := []struct {
		name   string
		accept string
	}{
		{name: "Exact", accept: "text/event-stream"},
		{name: "MixedCase", accept: "Text/Event-Stream"},
		{name: "WithParams", accept: "text/event-stream;q=0.9"},
		{name: "InList_WildcardLast", accept: "text/event-stream, */*;q=0.1"},
		{name: "InList_WildcardFirst", accept: "application/json, */*;q=0.5 , text/event-stream"},
		{name: "NoAccept", accept: ""},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			t.Parallel()

			compress := NewCompress()

			release := make(chan struct{})
			server := httptest.NewServer(compress.Wrap(http.HandlerFunc(func(rw http.ResponseWriter, req *http.Request) {
				rw.Header().Set("Content-Type", "text/event-stream")
				rw.WriteHeader(http.StatusOK)
				rw.(http.Flusher).Flush()

				select {
				case <-release:
				case <-req.Context().Done():
				}
			})))
			t.Cleanup(server.Close)
			t.Cleanup(func() { close(release) })

			ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
			defer cancel()

			req, err := http.NewRequestWithContext(ctx, http.MethodGet, server.URL, nil)
			require.NoError(t, err)
			if testCase.accept != "" {
				req.Header.Set("Accept", testCase.accept)
			}
			req.Header.Set("Accept-Encoding", "gzip")

			res, err := newCompressClient().Do(req)
			require.NoError(t, err)
			defer func() { _ = res.Body.Close() }()

			assert.Equal(t, http.StatusOK, res.StatusCode)
			assert.Equal(t, "text/event-stream", res.Header.Get("Content-Type"))
			assert.Empty(t, res.Header.Get("Content-Encoding"))
		})
	}
}

func TestCompressKeepsHijacker(t *testing.T) {
	t.Parallel()

	hijacked := make(chan bool, 1)
	server := httptest.NewServer(NewCompress().Wrap(http.HandlerFunc(func(rw http.ResponseWriter, req *http.Request) {
		hijacker, ok := rw.(http.Hijacker)
		if !ok {
			hijacked <- false
			return
		}

		conn, _, err := hijacker.Hijack()
		hijacked <- err == nil
		if err == nil {
			_ = conn.Close()
		}
	})))
	t.Cleanup(server.Close)

	req, err := http.NewRequest(http.MethodGet, server.URL, nil)
	require.NoError(t, err)
	req.Header.Set("Accept-Encoding", "gzip")

	res, err := newCompressClient().Do(req)
	if err == nil {
		_ = res.Body.Close()
	}

	assert.True(t, <-hijacked)
}
