package middleware

import (
	"bufio"
	"mime"
	"net"
	"net/http"
	"strings"

	"github.com/klauspost/compress/gzhttp"

	"github.com/SigNoz/signoz/pkg/errors"
)

type Compress struct {
	wrap func(http.Handler) http.HandlerFunc
}

func NewCompress() *Compress {
	wrap, err := gzhttp.NewWrapper(
		gzhttp.EnableZstd(false),
		gzhttp.ContentTypeFilter(compressibleContentType),
	)
	if err != nil {
		panic(err)
	}

	return &Compress{wrap: wrap}
}

func (middleware *Compress) Wrap(next http.Handler) http.Handler {
	return middleware.wrap(http.HandlerFunc(func(rw http.ResponseWriter, req *http.Request) {
		next.ServeHTTP(&eventStreamWriter{ResponseWriter: rw}, req)
	}))
}

// eventStreamWriter sends event streams uncompressed. gzhttp sends no headers
// until the first body byte and ignores Flush until then, so a stream that
// flushes before its first event would stall.
type eventStreamWriter struct {
	http.ResponseWriter
	started bool
}

func (writer *eventStreamWriter) start() {
	if writer.started {
		return
	}

	writer.started = true
	mediaType, _, _ := mime.ParseMediaType(writer.Header().Get("Content-Type"))
	if mediaType == "text/event-stream" {
		writer.Header().Set(gzhttp.HeaderNoCompression, "1")
	}
}

func (writer *eventStreamWriter) WriteHeader(code int) {
	if code >= http.StatusOK {
		writer.start()
	}

	writer.ResponseWriter.WriteHeader(code)
}

func (writer *eventStreamWriter) Write(data []byte) (int, error) {
	writer.start()
	return writer.ResponseWriter.Write(data)
}

func (writer *eventStreamWriter) Flush() {
	writer.start()

	// An empty write makes gzhttp send the headers of an uncompressed response.
	if len(writer.Header()[gzhttp.HeaderNoCompression]) != 0 {
		_, _ = writer.ResponseWriter.Write(nil)
	}

	if flusher, ok := writer.ResponseWriter.(http.Flusher); ok {
		flusher.Flush()
	}
}

func (writer *eventStreamWriter) Hijack() (net.Conn, *bufio.ReadWriter, error) {
	hijacker, ok := writer.ResponseWriter.(http.Hijacker)
	if !ok {
		return nil, nil, errors.NewInternalf(errors.CodeInternal, "cannot cast underlying response writer to Hijacker")
	}

	return hijacker.Hijack()
}

func (writer *eventStreamWriter) Unwrap() http.ResponseWriter {
	return writer.ResponseWriter
}

// compressibleContentType leaves out byte ranges: each part names offsets in the
// plain file. gzhttp itself skips a single range, whose Content-Range is a header.
func compressibleContentType(contentType string) bool {
	if !gzhttp.DefaultContentTypeFilter(contentType) {
		return false
	}

	contentType = strings.ToLower(contentType)
	if strings.HasPrefix(contentType, "image/") {
		return strings.HasPrefix(contentType, "image/svg") || strings.HasPrefix(contentType, "image/x-icon") || strings.HasPrefix(contentType, "image/vnd.microsoft.icon")
	}

	return !strings.HasPrefix(contentType, "font/woff") && !strings.HasPrefix(contentType, "multipart/byteranges")
}
