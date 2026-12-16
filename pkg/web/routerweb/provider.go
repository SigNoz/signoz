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
	"time"

	dictasset "github.com/H4ad/dictasset/packages/go"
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

	// dictionaryManifest is written by the dictasset build step in CI; local builds do not have it.
	dictionaryManifest = "dictasset.json"
)

type provider struct {
	config        web.Config
	indexContents []byte
	indexETag     string
	fileHandler   http.Handler
	handler       http.Handler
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

	provider := &provider{
		config:        config,
		indexContents: indexContents,
		indexETag:     indexETag(indexContents),
		fileHandler:   newPrecompressedHandler(http.Dir(config.Directory), config.Index),
	}
	provider.handler = newDictionaryHandler(ctx, logger, config.Directory, globalConfig, http.HandlerFunc(provider.ServeHTTP))

	return provider, nil
}

func (provider *provider) AddToRouter(router *mux.Router) error {
	// Registered under "/" so asset requests share the web route template, which logging.excluded_routes names.
	assetsCache := middleware.NewImmutableCache(assetsMaxAge)
	err := router.PathPrefix("/").
		MatcherFunc(provider.matchAsset).
		Handler(
			assetsCache.Wrap(provider.handler),
		).GetError()
	if err != nil {
		return errors.WrapInternalf(err, errors.CodeInternal, "unable to add web assets to router")
	}

	cache := middleware.NewCache(0)
	err = router.PathPrefix("/").
		Handler(
			cache.Wrap(provider.handler),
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
		// if the file doesn't exist, serve index.html
		if os.IsNotExist(err) {
			provider.serveIndex(rw, req)
			return
		}

		// if we got an error (that wasn't that the file doesn't exist) stating the
		// file, return a 500 internal server error and stop
		http.Error(rw, err.Error(), http.StatusInternalServerError)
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

// matchAsset matches files under /assets/, which are content-hashed, so their URL changes with their content.
func (provider *provider) matchAsset(req *http.Request, _ *mux.RouteMatch) bool {
	// a non-canonical URL can name a file outside /assets/ or get a redirect
	if req.URL.Path != path.Clean(req.URL.Path) {
		return false
	}

	if !strings.HasPrefix(req.URL.Path, assetsPathPrefix) {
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
	rw.Header().Set("ETag", provider.indexETag)

	if (req.Method == http.MethodGet || req.Method == http.MethodHead) && matchesIfNoneMatch(req.Header.Values("If-None-Match"), provider.indexETag) {
		rw.WriteHeader(http.StatusNotModified)
		return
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

// newDictionaryHandler serves compression dictionary variants (RFC 9842) when the build has a dictasset manifest, and falls back to next otherwise.
// It also answers 404 for the manifest and the variant files themselves.
func newDictionaryHandler(ctx context.Context, logger *slog.Logger, directory string, globalConfig global.Config, next http.Handler) http.Handler {
	if _, err := os.Stat(filepath.Join(directory, dictionaryManifest)); err != nil {
		return next
	}

	// the router receives paths with the external path already stripped, but browsers match dictionaries against the full URL
	assets, err := dictasset.Open(os.DirFS(directory), dictasset.Options{
		PublicBase:  globalConfig.ExternalPathTrailing(),
		RequestBase: "/",
	})
	if err != nil {
		logger.ErrorContext(ctx, "cannot open compression dictionaries, serving assets without them", errors.Attr(err))
		return next
	}

	return assets.Handler(next)
}
