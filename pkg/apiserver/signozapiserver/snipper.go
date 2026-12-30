package signozapiserver

import (
	"net/http"

	"github.com/gorilla/mux"

	"github.com/SigNoz/signoz/pkg/http/handler"
	"github.com/SigNoz/signoz/pkg/types"
	"github.com/SigNoz/signoz/pkg/types/snippertypes"
)

func (provider *provider) addSnipperRoutes(router *mux.Router) error {
	if err := router.Handle("/api/v1/snips", handler.New(
		provider.authzMiddleware.OpenAccess(provider.snipperHandler.Create),
		handler.OpenAPIDef{
			ID:                  "CreateSnip",
			Tags:                []string{"snips"},
			Summary:             "Create snip",
			Description:         "Creates or returns an existing short URL snip for the given relative URL within the caller's organization.",
			Request:             new(snippertypes.PostableSnip),
			RequestContentType:  "application/json",
			Response:            new(types.Identifiable),
			ResponseContentType: "application/json",
			SuccessStatusCode:   http.StatusCreated,
			ErrorStatusCodes:    []int{http.StatusBadRequest},
			Deprecated:          false,
			SecuritySchemes:     newScopedSecuritySchemes(nil),
		},
	)).Methods(http.MethodPost).GetError(); err != nil {
		return err
	}

	if err := router.Handle("/api/v1/snips/{id}", handler.New(
		provider.authzMiddleware.OpenAccess(provider.snipperHandler.GetByID),
		handler.OpenAPIDef{
			ID:                  "GetSnip",
			Tags:                []string{"snips"},
			Summary:             "Get snip",
			Description:         "Resolves a snip by id within the caller's organization and returns the stored relative URL components.",
			Request:             nil,
			RequestContentType:  "",
			Response:            new(snippertypes.GettableSnip),
			ResponseContentType: "application/json",
			SuccessStatusCode:   http.StatusOK,
			ErrorStatusCodes:    []int{http.StatusBadRequest, http.StatusNotFound},
			Deprecated:          false,
			SecuritySchemes:     newScopedSecuritySchemes(nil),
		},
	)).Methods(http.MethodGet).GetError(); err != nil {
		return err
	}

	return nil
}
