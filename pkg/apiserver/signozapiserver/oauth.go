package signozapiserver

import (
	"net/http"

	"github.com/gorilla/mux"
	openapi "github.com/swaggest/openapi-go"
	"github.com/swaggest/openapi-go/openapi3"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/flagger"
	pkghandler "github.com/SigNoz/signoz/pkg/http/handler"
	"github.com/SigNoz/signoz/pkg/http/render"
	"github.com/SigNoz/signoz/pkg/types/authtypes"
	"github.com/SigNoz/signoz/pkg/types/coretypes"
)

const oauthServerMetadataPath = "/.well-known/oauth-authorization-server"

// oauthOpenAPIHandler skips the default handler wrapper: that wraps every
// response in the house envelope, and these endpoints follow the OAuth wire
// contract (RFC 6749, RFC 7009 and RFC 8414).
type oauthOpenAPIHandler struct {
	handlerFunc http.HandlerFunc
	openAPIDef  pkghandler.OpenAPIDef
	resourceDef pkghandler.ResourceDef
}

func (handler *oauthOpenAPIHandler) ServeHTTP(rw http.ResponseWriter, req *http.Request) {
	handler.handlerFunc.ServeHTTP(rw, req)
}

func (handler *oauthOpenAPIHandler) ServeOpenAPI(opCtx openapi.OperationContext) {
	opCtx.SetID(handler.openAPIDef.ID)
	opCtx.SetTags(handler.openAPIDef.Tags...)
	opCtx.SetSummary(handler.openAPIDef.Summary)
	opCtx.SetDescription(handler.openAPIDef.Description)

	opCtx.AddReqStructure(
		handler.openAPIDef.Request,
		openapi.WithContentType(handler.openAPIDef.RequestContentType),
		openapi.WithCustomize(handler.addRequestExamples),
	)
	opCtx.AddReqStructure(handler.openAPIDef.RequestQuery)

	if handler.openAPIDef.Response != nil {
		opCtx.AddRespStructure(
			handler.openAPIDef.Response,
			openapi.WithContentType(handler.openAPIDef.ResponseContentType),
			openapi.WithHTTPStatus(handler.openAPIDef.SuccessStatusCode),
		)
	} else {
		opCtx.AddRespStructure(nil, openapi.WithHTTPStatus(handler.openAPIDef.SuccessStatusCode))
	}

	for _, statusCode := range append(handler.openAPIDef.ErrorStatusCodes, http.StatusInternalServerError) {
		opCtx.AddRespStructure(
			new(authtypes.OAuthError),
			openapi.WithContentType("application/json"),
			openapi.WithHTTPStatus(statusCode),
		)
	}

	// The feature gate answers before the handler and uses the house envelope.
	opCtx.AddRespStructure(
		render.ErrorResponse{Status: render.StatusError.String(), Error: &errors.JSON{}},
		openapi.WithContentType("application/json"),
		openapi.WithHTTPStatus(http.StatusNotFound),
	)
}

func (handler *oauthOpenAPIHandler) addRequestExamples(contentOrReference openapi.ContentOrReference) {
	requestBody, ok := contentOrReference.(*openapi3.RequestBodyOrRef)
	if !ok || requestBody.RequestBody == nil || len(handler.openAPIDef.RequestExamples) == 0 {
		return
	}

	mediaType, ok := requestBody.RequestBody.Content[handler.openAPIDef.RequestContentType]
	if !ok {
		return
	}

	mediaType.Examples = make(map[string]openapi3.ExampleOrRef, len(handler.openAPIDef.RequestExamples))
	for _, example := range handler.openAPIDef.RequestExamples {
		value := example.Value
		openAPIExample := openapi3.Example{Value: &value}
		openAPIExample.WithSummary(example.Summary)
		mediaType.Examples[example.Name] = openapi3.ExampleOrRef{Example: &openAPIExample}
	}

	requestBody.RequestBody.Content[handler.openAPIDef.RequestContentType] = mediaType
}

func (handler *oauthOpenAPIHandler) ResourceDefs() []pkghandler.ResourceDef {
	return []pkghandler.ResourceDef{handler.resourceDef}
}

func (provider *provider) addOAuthRoutes(router *mux.Router) error {
	serverMetadataHandler := &oauthOpenAPIHandler{
		handlerFunc: provider.authzMiddleware.OpenAccess(provider.gate.OnWithoutOrg(flagger.FeatureUseAuthClient, provider.sessionHandler.GetOAuthServerMetadata)),
		openAPIDef: pkghandler.OpenAPIDef{
			ID:                  "GetOAuthServerMetadata",
			Tags:                []string{"sessions"},
			Summary:             "Get OAuth authorization server metadata",
			Description:         "Returns the RFC 8414 authorization server metadata, built from global.external_url including its path prefix.",
			Response:            new(authtypes.OAuthServerMetadata),
			ResponseContentType: "application/json",
			SuccessStatusCode:   http.StatusOK,
		},
		resourceDef: pkghandler.BasicResourceDef{
			Resource: coretypes.ResourceMetaResourceSession,
			Verb:     coretypes.VerbRead,
			Category: coretypes.ActionCategoryAccessControl,
			Selector: coretypes.WildcardSelector,
		},
	}

	if err := router.Handle(oauthServerMetadataPath, serverMetadataHandler).Methods(http.MethodGet).GetError(); err != nil {
		return err
	}

	// RFC 8414 §3.1 inserts the well-known segment before the issuer's path.
	if externalPath := provider.globalConfig.ExternalPath(); externalPath != "" {
		if err := router.Handle(oauthServerMetadataPath+externalPath, serverMetadataHandler).Methods(http.MethodGet).GetError(); err != nil {
			return err
		}
	}

	if err := router.Handle("/oauth/authorize", &oauthOpenAPIHandler{
		handlerFunc: provider.authzMiddleware.OpenAccess(provider.gate.OnWithoutOrg(flagger.FeatureUseAuthClient, provider.sessionHandler.AuthorizeOAuth)),
		openAPIDef: pkghandler.OpenAPIDef{
			ID:                "AuthorizeOAuth",
			Tags:              []string{"sessions"},
			Summary:           "Start the OAuth authorization code flow",
			Description:       "Saves the authorization request and redirects to the consent page. An unknown client or redirect URI returns 400 without redirecting; any other invalid parameter redirects to the redirect URI with error, error_description and state (RFC 6749 §4.1.2.1).",
			RequestQuery:      new(authtypes.OAuthAuthorizeRequest),
			SuccessStatusCode: http.StatusFound,
			ErrorStatusCodes:  []int{http.StatusBadRequest},
		},
		resourceDef: pkghandler.BasicResourceDef{
			Resource: coretypes.ResourceMetaResourceSession,
			Verb:     coretypes.VerbRead,
			Category: coretypes.ActionCategoryAccessControl,
			Selector: coretypes.WildcardSelector,
		},
	}).Methods(http.MethodGet).GetError(); err != nil {
		return err
	}

	if err := router.Handle("/oauth/token", &oauthOpenAPIHandler{
		handlerFunc: provider.authzMiddleware.OpenAccess(provider.gate.OnWithoutOrg(flagger.FeatureUseAuthClient, provider.sessionHandler.CreateOAuthToken)),
		openAPIDef: pkghandler.OpenAPIDef{
			ID:                 "CreateOAuthToken",
			Tags:               []string{"sessions"},
			Summary:            "Create an OAuth token",
			Description:        "Issues a token for the authorization_code grant (with PKCE S256) or rotates one for the refresh_token grant. Responses are never cached.",
			Request:            new(authtypes.PostableOAuthToken),
			RequestContentType: "application/x-www-form-urlencoded",
			RequestExamples: []pkghandler.OpenAPIExample{
				{
					Name:    "authorization_code",
					Summary: "Exchange an auth code",
					Value: map[string]any{
						"grant_type":    "authorization_code",
						"code":          "<code>",
						"code_verifier": "<code verifier>",
						"redirect_uri":  "https://client.example.com/oauth/callback",
						"client_id":     "mcp.signozauthclient.com",
					},
				},
				{
					Name:    "refresh_token",
					Summary: "Rotate a refresh token",
					Value: map[string]any{
						"grant_type":    "refresh_token",
						"refresh_token": "<refresh token>",
						"client_id":     "mcp.signozauthclient.com",
					},
				},
			},
			Response:            new(authtypes.OAuthToken),
			ResponseContentType: "application/json",
			SuccessStatusCode:   http.StatusOK,
			ErrorStatusCodes:    []int{http.StatusBadRequest, http.StatusUnauthorized},
		},
		resourceDef: pkghandler.BasicResourceDef{
			Resource: coretypes.ResourceMetaResourceSession,
			Verb:     coretypes.VerbCreate,
			Category: coretypes.ActionCategoryAccessControl,
			Selector: coretypes.WildcardSelector,
		},
	}).Methods(http.MethodPost).GetError(); err != nil {
		return err
	}

	if err := router.Handle("/oauth/revoke", &oauthOpenAPIHandler{
		handlerFunc: provider.authzMiddleware.OpenAccess(provider.gate.OnWithoutOrg(flagger.FeatureUseAuthClient, provider.sessionHandler.RevokeOAuthToken)),
		openAPIDef: pkghandler.OpenAPIDef{
			ID:                 "RevokeOAuthToken",
			Tags:               []string{"sessions"},
			Summary:            "Revoke an OAuth token",
			Description:        "Revokes an access or refresh token (RFC 7009). Responds 200 when the token does not exist and 400 when it was issued to another client.",
			Request:            new(authtypes.PostableOAuthRevocation),
			RequestContentType: "application/x-www-form-urlencoded",
			SuccessStatusCode:  http.StatusOK,
			ErrorStatusCodes:   []int{http.StatusBadRequest, http.StatusUnauthorized},
		},
		resourceDef: pkghandler.BasicResourceDef{
			Resource: coretypes.ResourceMetaResourceSession,
			Verb:     coretypes.VerbDelete,
			Category: coretypes.ActionCategoryAccessControl,
			Selector: coretypes.WildcardSelector,
		},
	}).Methods(http.MethodPost).GetError(); err != nil {
		return err
	}

	return nil
}
