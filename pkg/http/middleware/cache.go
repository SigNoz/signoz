package middleware

import (
	"net/http"
	"strconv"
	"strings"
	"time"
)

var noCacheControl = NewCache(0).cacheControl

type Cache struct {
	cacheControl string
	successOnly  bool
}

func NewCache(maxAge time.Duration) *Cache {
	// Cache-Control: no-cache is equivalent to Cache-Control: max-age=0, must-revalidate as most HTTP/1.0 caches don't support no-cache directives
	directives := []string{
		"max-age=" + strconv.Itoa(int(maxAge.Seconds())),
		"no-cache",        // Note that no-cache does not mean "don't cache". no-cache allows caches to store a response but requires them to revalidate it before reuse.
		"private",         //If you forget to add private to a response with personalized content, then that response can be stored in a shared cache and end up being reused for multiple users, which can cause personal information to leak.
		"must-revalidate", // HTTP allows caches to reuse stale responses when they are disconnected from the origin server. must-revalidate is a way to prevent this from happening - either the stored response is revalidated with the origin server or a 504 (Gateway Timeout) response is generated.
	}

	return &Cache{
		cacheControl: strings.Join(directives, ","),
	}
}

func NewImmutableCache(maxAge time.Duration) *Cache {
	directives := []string{
		"public",
		"max-age=" + strconv.Itoa(int(maxAge.Seconds())),
		"immutable",
	}

	return &Cache{
		cacheControl: strings.Join(directives, ","),
		successOnly:  true,
	}
}

func (middleware *Cache) Wrap(next http.Handler) http.Handler {
	return http.HandlerFunc(func(rw http.ResponseWriter, req *http.Request) {
		rw.Header().Set("Cache-Control", middleware.cacheControl)
		if middleware.successOnly {
			rw = &successCacheWriter{ResponseWriter: rw}
		}

		next.ServeHTTP(rw, req)
	})
}

// successCacheWriter sends no-cache on responses other than a 2xx or a 304, so
// an error or a redirect does not outlive the fault behind it. Without the
// header a cache may store a 301 or a 404 for as long as it likes.
type successCacheWriter struct {
	http.ResponseWriter
}

func (writer *successCacheWriter) WriteHeader(code int) {
	if code >= http.StatusMultipleChoices && code != http.StatusNotModified {
		writer.Header().Set("Cache-Control", noCacheControl)
	}

	writer.ResponseWriter.WriteHeader(code)
}

func (writer *successCacheWriter) Unwrap() http.ResponseWriter {
	return writer.ResponseWriter
}
