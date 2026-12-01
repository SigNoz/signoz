package middleware

import (
	"net/http"
	"strings"

	"github.com/klauspost/compress/gzhttp"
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
	compressed := middleware.wrap(next)

	return http.HandlerFunc(func(rw http.ResponseWriter, req *http.Request) {
		// gzhttp sends no headers until the first body byte, which stalls event streams.
		if acceptsEventStream(req) {
			next.ServeHTTP(rw, req)
			return
		}

		compressed.ServeHTTP(rw, req)
	})
}

func acceptsEventStream(req *http.Request) bool {
	for _, accept := range req.Header.Values("Accept") {
		for _, mediaRange := range strings.Split(accept, ",") {
			mediaType, _, _ := strings.Cut(mediaRange, ";")
			if strings.EqualFold(strings.TrimSpace(mediaType), "text/event-stream") {
				return true
			}
		}
	}

	return false
}

func compressibleContentType(contentType string) bool {
	if !gzhttp.DefaultContentTypeFilter(contentType) {
		return false
	}

	contentType = strings.ToLower(contentType)
	if strings.HasPrefix(contentType, "image/") {
		return strings.HasPrefix(contentType, "image/svg") || strings.HasPrefix(contentType, "image/x-icon") || strings.HasPrefix(contentType, "image/vnd.microsoft.icon")
	}

	return !strings.HasPrefix(contentType, "font/woff")
}
