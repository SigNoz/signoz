package middleware

import (
	"bufio"
	"io"
	"mime"
	"net"
	"net/http"
	"strings"
	"sync"

	"github.com/klauspost/compress/gzhttp"
	"github.com/klauspost/compress/gzhttp/writer"
	"github.com/klauspost/compress/zstd"

	"github.com/SigNoz/signoz/pkg/errors"
)

const (
	// gzipLevel takes about two thirds of the time of the default level on query
	// responses, which come out up to 5% larger.
	gzipLevel = 3

	// zstdWindowSize is larger than the 128 KiB of gzhttp because the points of
	// query responses repeat over long distances.
	zstdWindowSize  = 512 << 10
	zstdConcurrency = 2
)

var zstdEncoders = sync.Pool{
	New: func() any {
		// the options are constant and valid, so there is no error to report
		encoder, _ := zstd.NewWriter(nil,
			zstd.WithEncoderLevel(zstd.SpeedFastest),
			zstd.WithEncoderConcurrency(zstdConcurrency),
			zstd.WithLowerEncoderMem(true),
			zstd.WithWindowSize(zstdWindowSize),
		)
		return encoder
	},
}

type pooledZstdWriter struct {
	*zstd.Encoder
}

func newPooledZstdWriter(rw io.Writer, _ int) writer.ZstdWriter {
	encoder := zstdEncoders.Get().(*zstd.Encoder)
	encoder.Reset(rw)
	return &pooledZstdWriter{Encoder: encoder}
}

func (w *pooledZstdWriter) Close() error {
	if w.Encoder == nil {
		return nil
	}

	err := w.Encoder.Close()
	w.Reset(nil)
	zstdEncoders.Put(w.Encoder)
	w.Encoder = nil
	return err
}

type Compress struct {
	wrap func(http.Handler) http.HandlerFunc
}

func NewCompress() *Compress {
	wrap, err := gzhttp.NewWrapper(
		gzhttp.CompressionLevel(gzipLevel),
		gzhttp.ZstdImplementation(writer.ZstdWriterFactory{
			Levels: func() (int, int) { return int(zstd.SpeedFastest), int(zstd.SpeedFastest) },
			New:    newPooledZstdWriter,
		}),
		gzhttp.ContentTypeFilter(compressibleContentType),
	)
	if err != nil {
		panic(err)
	}

	return &Compress{wrap: wrap}
}

// Wrap compresses responses with zstd when the client accepts it, and gzip otherwise.
func (middleware *Compress) Wrap(next http.Handler) http.Handler {
	compressed := middleware.wrap(http.HandlerFunc(func(rw http.ResponseWriter, req *http.Request) {
		next.ServeHTTP(&eventStreamWriter{ResponseWriter: rw}, req)
	}))

	return http.HandlerFunc(func(rw http.ResponseWriter, req *http.Request) {
		if req.Header.Get("Upgrade") != "" {
			next.ServeHTTP(rw, req)
			return
		}

		compressed.ServeHTTP(rw, req)
	})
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
