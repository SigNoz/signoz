package signoz

import (
	"bytes"
	"context"
	"encoding/json"
	"os"
	"reflect"

	"github.com/SigNoz/signoz/pkg/alertmanager"
	"github.com/SigNoz/signoz/pkg/apiserver"
	"github.com/SigNoz/signoz/pkg/apiserver/signozapiserver"
	"github.com/SigNoz/signoz/pkg/auditor"
	"github.com/SigNoz/signoz/pkg/authz"
	"github.com/SigNoz/signoz/pkg/factory"
	"github.com/SigNoz/signoz/pkg/flagger"
	"github.com/SigNoz/signoz/pkg/gateway"
	"github.com/SigNoz/signoz/pkg/global"
	"github.com/SigNoz/signoz/pkg/http/handler"
	"github.com/SigNoz/signoz/pkg/identn"
	"github.com/SigNoz/signoz/pkg/instrumentation"
	"github.com/SigNoz/signoz/pkg/licensing"
	"github.com/SigNoz/signoz/pkg/modules/aiobservability"
	"github.com/SigNoz/signoz/pkg/modules/authclient"
	"github.com/SigNoz/signoz/pkg/modules/authdomain"
	"github.com/SigNoz/signoz/pkg/modules/changes"
	"github.com/SigNoz/signoz/pkg/modules/cloudintegration"
	"github.com/SigNoz/signoz/pkg/modules/dashboard"
	"github.com/SigNoz/signoz/pkg/modules/fields"
	"github.com/SigNoz/signoz/pkg/modules/inframonitoring"
	"github.com/SigNoz/signoz/pkg/modules/llmpricingrule"
	"github.com/SigNoz/signoz/pkg/modules/logspipeline"
	"github.com/SigNoz/signoz/pkg/modules/metricreductionrule"
	"github.com/SigNoz/signoz/pkg/modules/metricsexplorer"
	"github.com/SigNoz/signoz/pkg/modules/organization"
	"github.com/SigNoz/signoz/pkg/modules/overlays"
	"github.com/SigNoz/signoz/pkg/modules/preference"
	"github.com/SigNoz/signoz/pkg/modules/promote"
	"github.com/SigNoz/signoz/pkg/modules/quickfilter"
	"github.com/SigNoz/signoz/pkg/modules/rawdataexport"
	"github.com/SigNoz/signoz/pkg/modules/rulestatehistory"
	"github.com/SigNoz/signoz/pkg/modules/savedview"
	"github.com/SigNoz/signoz/pkg/modules/serviceaccount"
	"github.com/SigNoz/signoz/pkg/modules/session"
	"github.com/SigNoz/signoz/pkg/modules/spanmapper"
	"github.com/SigNoz/signoz/pkg/modules/tracedetail"
	"github.com/SigNoz/signoz/pkg/modules/user"
	"github.com/SigNoz/signoz/pkg/prometheus"
	"github.com/SigNoz/signoz/pkg/querier"
	"github.com/SigNoz/signoz/pkg/ruler"
	"github.com/SigNoz/signoz/pkg/sharder"
	"github.com/SigNoz/signoz/pkg/statsreporter"
	"github.com/SigNoz/signoz/pkg/subscription"
	"github.com/SigNoz/signoz/pkg/types/authtypes"
	"github.com/SigNoz/signoz/pkg/web"
	"github.com/SigNoz/signoz/pkg/zeus"
	"github.com/swaggest/jsonschema-go"
	"github.com/swaggest/openapi-go"
	"github.com/swaggest/openapi-go/openapi3"
	"gopkg.in/yaml.v2"
)

const signozDiscriminatorKey string = "x-signoz-discriminator"

type OpenAPI struct {
	apiserver apiserver.APIServer
	reflector *openapi3.Reflector
	collector *handler.OpenAPICollector
}

func NewOpenAPI(ctx context.Context, instrumentation instrumentation.Instrumentation) (*OpenAPI, error) {
	apiserver, err := signozapiserver.NewFactory(
		struct{ organization.Getter }{},
		struct{ authz.AuthZ }{},
		struct{ organization.Handler }{},
		struct{ user.Handler }{},
		struct{ session.Handler }{},
		struct{ authdomain.Handler }{},
		struct{ authdomain.Module }{},
		struct{ authclient.Handler }{},
		struct{ preference.Handler }{},
		struct{ global.Handler }{},
		struct{ promote.Handler }{},
		struct{ flagger.Flagger }{},
		struct{ flagger.Handler }{},
		struct{ dashboard.Module }{},
		struct{ dashboard.Handler }{},
		struct{ metricsexplorer.Handler }{},
		struct{ metricreductionrule.Handler }{},
		struct{ inframonitoring.Handler }{},
		struct{ gateway.Handler }{},
		struct{ gateway.Gateway }{},
		struct{ fields.Handler }{},
		struct{ aiobservability.Handler }{},
		struct{ changes.Handler }{},
		struct{ overlays.Handler }{},
		struct{ authz.Handler }{},
		struct{ rawdataexport.Handler }{},
		struct{ zeus.Handler }{},
		struct{ licensing.Handler }{},
		struct{ subscription.Handler }{},
		struct{ querier.Handler }{},
		struct{ serviceaccount.Handler }{},
		struct{ serviceaccount.Getter }{},
		struct{ user.Getter }{},
		struct{ factory.Handler }{},
		struct{ cloudintegration.Handler }{},
		struct{ rulestatehistory.Handler }{},
		struct{ spanmapper.Handler }{},
		struct{ alertmanager.Handler }{},
		struct{ alertmanager.Alertmanager }{},
		struct{ prometheus.Handler }{},
		struct{ llmpricingrule.Handler }{},
		struct{ tracedetail.Handler }{},
		struct{ ruler.Handler }{},
		struct{ ruler.Ruler }{},
		struct{ statsreporter.Handler }{},
		struct{ savedview.Handler }{},
		struct{ logspipeline.Handler }{},
		global.Config{},
		struct{ identn.IdentNResolver }{},
		struct{ sharder.Sharder }{},
		struct{ auditor.Auditor }{},
		struct{ web.Web }{},
		struct{ quickfilter.Module }{},
		struct{ quickfilter.Handler }{},
	).New(ctx, instrumentation.ToProviderSettings(), apiserver.Config{})
	if err != nil {
		return nil, err
	}

	reflector := openapi3.NewReflector()
	reflector.JSONSchemaReflector().DefaultOptions = append(reflector.JSONSchemaReflector().DefaultOptions, jsonschema.InterceptDefName(func(t reflect.Type, defaultDefName string) string {
		if defaultDefName == "RenderSuccessResponse" {
			field, ok := t.FieldByName("Data")
			if !ok {
				return defaultDefName
			}

			return field.Type.Name()
		}

		return defaultDefName
	}), jsonschema.InterceptProp(keepDescriptionOnReferencedProperty))

	reflector.Spec.WithInfo(*(&openapi3.Info{}).
		WithTitle("SigNoz").
		WithDescription("OpenTelemetry-Native Logs, Metrics and Traces in a single pane").
		WithTermsOfService("https://signoz.io/terms-of-service/").
		WithContact(*(&openapi3.Contact{}).
			WithName("SigNoz Support").
			WithURL("https://signoz.io").
			WithEmail("support@signoz.io")),
	)

	reflector.Spec.WithServers(
		// Default server
		*(&openapi3.Server{}).WithURL("https://{host}:{port}{base_path}").
			WithDescription("The fully qualified URL to the SigNoz APIServer.").
			WithVariablesItem("host", *(&openapi3.ServerVariable{}).
				WithDefault("localhost").
				WithDescription("The host of the SigNoz APIServer")).
			WithVariablesItem("port", *(&openapi3.ServerVariable{}).
				WithDefault("8080").
				WithDescription("The port of the SigNoz APIServer")).
			WithVariablesItem("base_path", *(&openapi3.ServerVariable{}).
				WithDefault("/").
				WithDescription("The base path of the SigNoz APIServer")),
	)

	reflector.SpecSchema().SetAPIKeySecurity(authtypes.IdentNProviderAPIKey.StringValue(), "SigNoz-Api-Key", openapi.InHeader, "API Keys")
	reflector.SpecSchema().SetHTTPBearerTokenSecurity(authtypes.IdentNProviderTokenizer.StringValue(), "Tokenizer", "Tokens generated by the tokenizer")

	collector := handler.NewOpenAPICollector(reflector)

	return &OpenAPI{
		apiserver: apiserver,
		reflector: reflector,
		collector: collector,
	}, nil
}

// keepDescriptionOnReferencedProperty wraps a referenced property schema in
// allOf when the field carries a description. OpenAPI 3.0 allows no siblings
// next to $ref, so without this the description tag on a field whose type is a
// named schema (an enum or a struct) is silently dropped from the spec.
func keepDescriptionOnReferencedProperty(params jsonschema.InterceptPropParams) error {
	if !params.Processed || params.PropertySchema == nil {
		return nil
	}

	schema := params.PropertySchema
	if schema.Ref == nil || schema.Description == nil || *schema.Description == "" {
		return nil
	}

	ref := *schema.Ref
	schema.Ref = nil
	schema.AllOf = []jsonschema.SchemaOrBool{(&jsonschema.Schema{}).WithRef(ref).ToSchemaOrBool()}

	return nil
}

func (openapi *OpenAPI) CreateAndWrite(path string) error {
	if err := openapi.apiserver.Router().Walk(openapi.collector.Walker); err != nil {
		return err
	}

	attachDiscriminators(openapi.reflector.Spec)
	openapi.collector.AttachStabilities(openapi.reflector.Spec)

	// The library's MarshalYAML does a JSON round-trip that converts all numbers
	// to float64, causing large integers (e.g. epoch millisecond timestamps) to
	// render in scientific notation (1.6409952e+12).
	jsonData, err := openapi.reflector.Spec.MarshalJSON()
	if err != nil {
		return err
	}

	dec := json.NewDecoder(bytes.NewReader(jsonData))
	dec.UseNumber()

	var v any
	if err := dec.Decode(&v); err != nil {
		return err
	}

	convertJSONNumbers(v)

	spec, err := yaml.Marshal(v)
	if err != nil {
		return err
	}

	return os.WriteFile(path, spec, 0o600)
}

// convertJSONNumbers recursively walks a decoded JSON structure and converts
// json.Number values to int64 (preferred) or float64 so that YAML marshaling
// renders them as plain numbers instead of quoted strings.
func convertJSONNumbers(v interface{}) {
	switch val := v.(type) {
	case map[string]interface{}:
		for k, elem := range val {
			if n, ok := elem.(json.Number); ok {
				if i, err := n.Int64(); err == nil {
					val[k] = i
				} else if f, err := n.Float64(); err == nil {
					val[k] = f
				}
			} else {
				convertJSONNumbers(elem)
			}
		}
	case []interface{}:
		for i, elem := range val {
			if n, ok := elem.(json.Number); ok {
				if i64, err := n.Int64(); err == nil {
					val[i] = i64
				} else if f, err := n.Float64(); err == nil {
					val[i] = f
				}
			} else {
				convertJSONNumbers(elem)
			}
		}
	}
}

// attachDiscriminators promotes x-signoz-discriminator extensions
// into openapi3 Discriminator fields. Malformed markers are dropped.
func attachDiscriminators(spec *openapi3.Spec) {
	if spec.Components == nil || spec.Components.Schemas == nil {
		return
	}

	for name, entry := range spec.Components.Schemas.MapOfSchemaOrRefValues {
		if entry.Schema == nil {
			continue
		}

		raw, ok := entry.Schema.MapOfAnything[signozDiscriminatorKey]
		if !ok {
			continue
		}

		marker, ok := raw.(map[string]any)
		if !ok {
			continue
		}

		propertyName, ok := marker["propertyName"].(string)
		if !ok || propertyName == "" {
			continue
		}

		disc := openapi3.Discriminator{PropertyName: propertyName}
		if rawMapping, ok := marker["mapping"]; ok {
			if mapping, ok := rawMapping.(map[string]string); ok {
				disc.Mapping = mapping
			} else if mapping, ok := rawMapping.(map[string]any); ok {
				converted := make(map[string]string, len(mapping))
				for k, v := range mapping {
					if s, ok := v.(string); ok {
						converted[k] = s
					}
				}
				disc.Mapping = converted
			}
		}

		entry.Schema.Discriminator = &disc
		delete(entry.Schema.MapOfAnything, signozDiscriminatorKey)

		// The parent's reflected `properties` / `required` duplicate
		// what the oneOf variants already declare, and orval intersects
		// the two — turning a clean discriminated union DTO into a
		// noisy union of intersections. Drop them here.
		entry.Schema.Properties = nil
		entry.Schema.Required = nil

		spec.Components.Schemas.MapOfSchemaOrRefValues[name] = entry
	}
}
