package signozapiserver

import (
	"net/http"

	"github.com/gorilla/mux"
)

func (provider *provider) addOAuthRoutes(router *mux.Router) error {
	if err := router.Handle("/.well-known/oauth-authorization-server", provider.authzMiddleware.OpenAccess(provider.oauthHandler.GetMetadata)).Methods(http.MethodGet).GetError(); err != nil {
		return err
	}

	if err := router.Handle("/oauth/authorize", provider.authzMiddleware.OpenAccess(provider.oauthHandler.Authorize)).Methods(http.MethodGet).GetError(); err != nil {
		return err
	}

	if err := router.Handle("/oauth/token", provider.authzMiddleware.OpenAccess(provider.oauthHandler.CreateToken)).Methods(http.MethodPost).GetError(); err != nil {
		return err
	}

	return router.Handle("/oauth/revoke", provider.authzMiddleware.OpenAccess(provider.oauthHandler.Revoke)).Methods(http.MethodPost).GetError()
}
