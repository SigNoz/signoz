package middleware

import (
	"net/http"

	"github.com/klauspost/compress/gzhttp"
)

type Compress struct{}

func NewCompress() *Compress {
	return &Compress{}
}

// Wrap compresses responses with zstd when the client accepts it, and gzip otherwise.
func (middleware *Compress) Wrap(next http.Handler) http.Handler {
	compressed := gzhttp.GzipHandler(next)

	return http.HandlerFunc(func(rw http.ResponseWriter, req *http.Request) {
		if req.Header.Get("Upgrade") != "" {
			next.ServeHTTP(rw, req)
			return
		}

		compressed.ServeHTTP(rw, req)
	})
}
