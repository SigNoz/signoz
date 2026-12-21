package signozapiserver

import (
	"net/http"

	"github.com/gorilla/mux"
)

// OAuth routes return RFC bodies rather than the SigNoz envelope, so they are plain handlers and stay out of the OpenAPI spec.
func (provider *provider) addOAuthRoutes(router *mux.Router) error {
	if err := router.Handle("/.well-known/oauth-authorization-server", provider.authzMiddleware.OpenAccess(provider.sessionHandler.GetOAuthServerMetadata)).Methods(http.MethodGet).GetError(); err != nil {
		return err
	}

	if err := router.Handle("/oauth/authorize", provider.authzMiddleware.OpenAccess(provider.sessionHandler.AuthorizeOAuth)).Methods(http.MethodGet).GetError(); err != nil {
		return err
	}

	if err := router.Handle("/oauth/token", provider.authzMiddleware.OpenAccess(provider.sessionHandler.CreateOAuthToken)).Methods(http.MethodPost).GetError(); err != nil {
		return err
	}

	if err := router.Handle("/oauth/revoke", provider.authzMiddleware.OpenAccess(provider.sessionHandler.RevokeOAuthToken)).Methods(http.MethodPost).GetError(); err != nil {
		return err
	}

	return nil
}
