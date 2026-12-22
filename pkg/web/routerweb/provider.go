package routerweb

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"html/template"
	"log/slog"
	"net/http"
	"os"
	"path"
	"path/filepath"
	"strings"
	"syscall"
	"time"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/factory"
	"github.com/SigNoz/signoz/pkg/global"
	"github.com/SigNoz/signoz/pkg/http/middleware"
	"github.com/SigNoz/signoz/pkg/web"
	"github.com/gorilla/mux"
)

const (
	assetsPathPrefix = "/assets/"
	assetsMaxAge     = 365 * 24 * time.Hour
)

type provider struct {
	logger        *slog.Logger
	config        web.Config
	indexContents []byte
	indexETag     string
	fileHandler   http.Handler
}

func NewFactory(globalConfig global.Config) factory.ProviderFactory[web.Web, web.Config] {
	return factory.NewProviderFactory(factory.MustNewName("router"), func(ctx context.Context, settings factory.ProviderSettings, config web.Config) (web.Web, error) {
		return New(ctx, settings, config, globalConfig)
	})
}

func New(ctx context.Context, settings factory.ProviderSettings, config web.Config, globalConfig global.Config) (web.Web, error) {
	fi, err := os.Stat(config.Directory)
	if err != nil {
		return nil, errors.WrapInvalidInputf(err, errors.CodeInvalidInput, "cannot access web directory")
	}

	if !fi.IsDir() {
		return nil, errors.NewInvalidInputf(errors.CodeInvalidInput, "web directory is not a directory")
	}

	indexPath := filepath.Join(config.Directory, config.Index)
	raw, err := os.ReadFile(indexPath)
	if err != nil {
		return nil, errors.WrapInvalidInputf(err, errors.CodeInvalidInput, "cannot read %q in web directory", config.Index)
	}

	webSettings := web.NewSettings(config)
	settingsJSON, err := json.Marshal(webSettings)
	if err != nil {
		return nil, errors.WrapInternalf(err, errors.CodeInternal, "cannot marshal web settings to JSON")
	}

	logger := factory.NewScopedProviderSettings(settings, "github.com/SigNoz/signoz/pkg/web/routerweb").Logger()
	indexContents := web.NewIndex(ctx, logger, config.Index, raw, web.TemplateData{
		BaseHref: globalConfig.ExternalPathTrailing(),
		Settings: template.JS(settingsJSON),
	})

	return &provider{
		logger:        logger,
		config:        config,
		indexContents: indexContents,
		indexETag:     indexETag(indexContents),
		fileHandler:   newPrecompressedHandler(http.Dir(config.Directory), config.Index),
	}, nil
}

func (provider *provider) AddToRouter(router *mux.Router) error {
	// Registered under "/" so asset requests share the web route template, which logging.excluded_routes names.
	// The file handler has no index fallback: a file removed after the match must not cache index.html as an asset.
	assetsCache := middleware.NewImmutableCache(assetsMaxAge)
	err := router.PathPrefix("/").
		MatcherFunc(provider.matchAsset).
		Handler(
			assetsCache.Wrap(provider.fileHandler),
		).GetError()
	if err != nil {
		return errors.WrapInternalf(err, errors.CodeInternal, "unable to add web assets to router")
	}

	cache := middleware.NewCache(0)
	err = router.PathPrefix("/").
		Handler(
			cache.Wrap(http.HandlerFunc(provider.ServeHTTP)),
		).GetError()
	if err != nil {
		return errors.WrapInternalf(err, errors.CodeInternal, "unable to add web to router")
	}

	return nil
}

func (provider *provider) ServeHTTP(rw http.ResponseWriter, req *http.Request) {
	// Join internally call path.Clean to prevent directory traversal
	filePath := filepath.Join(provider.config.Directory, req.URL.Path)

	// check whether a file exists or is a directory at the given path
	fi, err := os.Stat(filePath)
	if err != nil {
		// if no file can exist at this path, serve index.html
		if isMissingFile(err) {
			provider.serveIndex(rw, req)
			return
		}

		// if we got an error (that wasn't that the file doesn't exist) stating the
		// file, return a 500 internal server error and stop. The error names the
		// web directory, so it only goes to the log.
		provider.logger.ErrorContext(req.Context(), "cannot stat web file", errors.Attr(err))
		http.Error(rw, http.StatusText(http.StatusInternalServerError), http.StatusInternalServerError)
		return
	}

	if fi.IsDir() {
		// path is a directory, serve index.html
		provider.serveIndex(rw, req)
		return
	}

	// otherwise, use http.FileServer to serve the static file
	provider.fileHandler.ServeHTTP(rw, req)
}

// isMissingFile also covers paths that cannot name a file: one below a regular
// file, one with a segment over the file system's limit, one with a NUL byte.
func isMissingFile(err error) bool {
	return os.IsNotExist(err) ||
		errors.Is(err, syscall.ENOTDIR) ||
		errors.Is(err, syscall.ENAMETOOLONG) ||
		errors.Is(err, syscall.EINVAL)
}

// matchAsset matches files under /assets/ whose URL changes with their content, because the name carries a content hash.
func (provider *provider) matchAsset(req *http.Request, _ *mux.RouteMatch) bool {
	// a non-canonical URL can name a file outside /assets/ or get a redirect
	if req.URL.Path != path.Clean(req.URL.Path) {
		return false
	}

	if !strings.HasPrefix(req.URL.Path, assetsPathPrefix) {
		return false
	}

	// A source map reuses the hash of its chunk, which covers only the minified
	// code. The map also embeds the original source, so a comment-only edit
	// changes the map but not its URL, and an immutable copy would go stale.
	if path.Ext(req.URL.Path) == ".map" {
		return false
	}

	filePath := filepath.Join(provider.config.Directory, req.URL.Path)

	// a missing file or a directory serves index.html
	fi, err := os.Stat(filePath)
	if err != nil {
		return false
	}

	return !fi.IsDir()
}

func (provider *provider) serveIndex(rw http.ResponseWriter, req *http.Request) {
	// On a PUT, a client reads the ETag as the version of what it just stored.
	if req.Method == http.MethodGet || req.Method == http.MethodHead {
		rw.Header().Set("ETag", provider.indexETag)

		if matchesIfNoneMatch(req.Header.Values("If-None-Match"), provider.indexETag) {
			rw.WriteHeader(http.StatusNotModified)
			return
		}
	}

	rw.Header().Set("Content-Type", "text/html; charset=utf-8")
	_, _ = rw.Write(provider.indexContents)
}

// Weak because the compression middleware may gzip the index after this
// handler, so one ETag labels both the gzip and the plain body.
func indexETag(contents []byte) string {
	sum := sha256.Sum256(contents)
	return `W/"` + hex.EncodeToString(sum[:16]) + `"`
}

func matchesIfNoneMatch(values []string, etag string) bool {
	opaque := strings.TrimPrefix(etag, "W/")

	for _, value := range values {
		for _, candidate := range strings.Split(value, ",") {
			candidate = strings.TrimSpace(candidate)
			if candidate == "*" || strings.TrimPrefix(candidate, "W/") == opaque {
				return true
			}
		}
	}

	return false
}
