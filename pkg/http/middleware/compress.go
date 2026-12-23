package middleware

import (
	"io"
	"net/http"
	"sync"

	"github.com/klauspost/compress/gzhttp"
	"github.com/klauspost/compress/gzhttp/writer"
	"github.com/klauspost/compress/zstd"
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
	)
	if err != nil {
		panic(err)
	}

	return &Compress{wrap: wrap}
}

// Wrap compresses responses with zstd when the client accepts it, and gzip otherwise.
func (middleware *Compress) Wrap(next http.Handler) http.Handler {
	compressed := middleware.wrap(next)

	return http.HandlerFunc(func(rw http.ResponseWriter, req *http.Request) {
		if req.Header.Get("Upgrade") != "" {
			next.ServeHTTP(rw, req)
			return
		}

		compressed.ServeHTTP(rw, req)
	})
}
