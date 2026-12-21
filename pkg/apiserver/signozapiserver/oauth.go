package signozapiserver

import (
	"net/http"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/flagger"
	"github.com/SigNoz/signoz/pkg/http/handler"
	"github.com/SigNoz/signoz/pkg/http/render"
	"github.com/SigNoz/signoz/pkg/types/authtypes"
	"github.com/SigNoz/signoz/pkg/types/coretypes"
	"github.com/gorilla/mux"
	openapi "github.com/swaggest/openapi-go"
)

const oauthServerMetadataPath = "/.well-known/oauth-authorization-server"

// oauthOpenAPIHandler skips the default handler wrapper: that wraps every
// response in the house envelope, and these endpoints follow the OAuth wire
// contract (RFC 6749, RFC 7009 and RFC 8414).
type oauthOpenAPIHandler struct {
	handlerFunc http.HandlerFunc
	openAPIDef  handler.OpenAPIDef
	resourceDef handler.ResourceDef
}

func (h *oauthOpenAPIHandler) ServeHTTP(rw http.ResponseWriter, req *http.Request) {
	h.handlerFunc.ServeHTTP(rw, req)
}

func (h *oauthOpenAPIHandler) ServeOpenAPI(opCtx openapi.OperationContext) {
	opCtx.SetID(h.openAPIDef.ID)
	opCtx.SetTags(h.openAPIDef.Tags...)
	opCtx.SetSummary(h.openAPIDef.Summary)
	opCtx.SetDescription(h.openAPIDef.Description)

	opCtx.AddReqStructure(h.openAPIDef.Request, openapi.WithContentType(h.openAPIDef.RequestContentType))
	opCtx.AddReqStructure(h.openAPIDef.RequestQuery)

	if h.openAPIDef.Response != nil {
		opCtx.AddRespStructure(
			h.openAPIDef.Response,
			openapi.WithContentType(h.openAPIDef.ResponseContentType),
			openapi.WithHTTPStatus(h.openAPIDef.SuccessStatusCode),
		)
	} else {
		opCtx.AddRespStructure(nil, openapi.WithHTTPStatus(h.openAPIDef.SuccessStatusCode))
	}

	for _, statusCode := range append(h.openAPIDef.ErrorStatusCodes, http.StatusInternalServerError) {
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

func (h *oauthOpenAPIHandler) ResourceDefs() []handler.ResourceDef {
	return []handler.ResourceDef{h.resourceDef}
}

func (provider *provider) addOAuthRoutes(router *mux.Router) error {
	serverMetadataHandler := &oauthOpenAPIHandler{
		handlerFunc: provider.authzMiddleware.OpenAccess(provider.gate.OnWithoutOrg(flagger.FeatureUseAuthClient, provider.sessionHandler.GetOAuthServerMetadata)),
		openAPIDef: handler.OpenAPIDef{
			ID:                  "GetOAuthServerMetadata",
			Tags:                []string{"sessions"},
			Summary:             "Get OAuth authorization server metadata",
			Description:         "Returns the RFC 8414 authorization server metadata, built from global.external_url including its path prefix.",
			Response:            new(authtypes.OAuthServerMetadata),
			ResponseContentType: "application/json",
			SuccessStatusCode:   http.StatusOK,
		},
		resourceDef: handler.BasicResourceDef{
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
		openAPIDef: handler.OpenAPIDef{
			ID:                "AuthorizeOAuth",
			Tags:              []string{"sessions"},
			Summary:           "Start the OAuth authorization code flow",
			Description:       "Saves the authorization request and redirects to the consent page. An unknown client or redirect URI returns 400 without redirecting; any other invalid parameter redirects to the redirect URI with error, error_description and state (RFC 6749 §4.1.2.1).",
			RequestQuery:      new(authtypes.OAuthAuthorizeRequest),
			SuccessStatusCode: http.StatusFound,
			ErrorStatusCodes:  []int{http.StatusBadRequest},
		},
		resourceDef: handler.BasicResourceDef{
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
		openAPIDef: handler.OpenAPIDef{
			ID:                  "CreateOAuthToken",
			Tags:                []string{"sessions"},
			Summary:             "Create an OAuth token",
			Description:         "Issues a token for the authorization_code grant (with PKCE S256) or rotates one for the refresh_token grant. Responses are never cached.",
			Request:             new(authtypes.PostableOAuthToken),
			RequestContentType:  "application/x-www-form-urlencoded",
			Response:            new(authtypes.OAuthToken),
			ResponseContentType: "application/json",
			SuccessStatusCode:   http.StatusOK,
			ErrorStatusCodes:    []int{http.StatusBadRequest, http.StatusUnauthorized},
		},
		resourceDef: handler.BasicResourceDef{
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
		openAPIDef: handler.OpenAPIDef{
			ID:                 "RevokeOAuthToken",
			Tags:               []string{"sessions"},
			Summary:            "Revoke an OAuth token",
			Description:        "Revokes an access or refresh token (RFC 7009). Responds 200 whether or not the token existed.",
			Request:            new(authtypes.PostableOAuthRevocation),
			RequestContentType: "application/x-www-form-urlencoded",
			SuccessStatusCode:  http.StatusOK,
			ErrorStatusCodes:   []int{http.StatusBadRequest},
		},
		resourceDef: handler.BasicResourceDef{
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
