package signozapiserver

import (
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strconv"
	"strings"
	"testing"

	"github.com/SigNoz/signoz/pkg/factory"
	pkghandler "github.com/SigNoz/signoz/pkg/http/handler"
	"github.com/SigNoz/signoz/pkg/http/middleware"
	"github.com/gorilla/mux"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"github.com/swaggest/openapi-go/openapi3"
)

func TestLivezOpenAPIHandler(t *testing.T) {
	router := mux.NewRouter()
	apiProvider := &provider{
		authzMiddleware: middleware.NewAuthZ(slog.Default(), nil, nil),
		factoryHandler:  factory.NewHandler(nil),
	}
	require.NoError(t, apiProvider.addRegistryRoutes(router))

	recorder := httptest.NewRecorder()
	router.ServeHTTP(recorder, httptest.NewRequest(http.MethodGet, "/api/v2/livez", nil))
	assert.Equal(t, http.StatusOK, recorder.Code)
	assert.JSONEq(t, `{"status":"success"}`, recorder.Body.String())

	reflector := openapi3.NewReflector()
	collector := pkghandler.NewOpenAPICollector(reflector)
	require.NoError(t, router.Walk(collector.Walker))

	operation := reflector.Spec.Paths.MapOfPathItemValues["/api/v2/livez"].MapOfOperationValues["get"]
	response := operation.Responses.MapOfResponseOrRefValues[strconv.Itoa(http.StatusOK)].Response
	require.NotNil(t, response)

	mediaType, ok := response.Content["application/json"]
	require.True(t, ok)
	require.NotNil(t, mediaType.Schema)

	schema := mediaType.Schema.Schema
	if schema == nil {
		require.NotNil(t, mediaType.Schema.SchemaReference)
		name := strings.TrimPrefix(mediaType.Schema.SchemaReference.Ref, "#/components/schemas/")
		require.NotNil(t, reflector.Spec.Components.Schemas)
		schema = reflector.Spec.Components.Schemas.MapOfSchemaOrRefValues[name].Schema
	}
	require.NotNil(t, schema)
	assert.Equal(t, []string{"status"}, schema.Required)
	assert.Contains(t, schema.Properties, "status")
	assert.NotContains(t, schema.Properties, "data")
	assert.Contains(t, operation.Responses.MapOfResponseOrRefValues, strconv.Itoa(http.StatusInternalServerError))
}
