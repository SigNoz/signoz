package signozapiserver

import "github.com/SigNoz/signoz/pkg/http/handler"

func postableLogPipelineExamples() []handler.OpenAPIExample {
	return []handler.OpenAPIExample{
		{
			Name:        "parse_json_body",
			Summary:     "Parse a JSON body",
			Description: "Parses the body of the logs of one service into attributes. The server derives the name from displayName.",
			Value: map[string]any{
				"name":        "checkout-json-logs",
				"displayName": "Checkout JSON logs",
				"description": "Moves the fields of the JSON body to attributes.",
				"filter":      `resource["service.name"] == "checkout"`,
				"spec":        logPipelineExampleSpec(),
			},
		},
	}
}

func updatableLogPipelineExamples() []handler.OpenAPIExample {
	return []handler.OpenAPIExample{
		{
			Name:        "replace_filter",
			Summary:     "Change the filter",
			Description: "Every field is replaced, so the spec and state are sent again unchanged. updatedAt comes from the pipeline that was read.",
			Value: map[string]any{
				"displayName": "Checkout JSON logs",
				"description": "Moves the fields of the JSON body to attributes.",
				"filter":      `resource["service.name"] == "checkout-v2"`,
				"spec":        logPipelineExampleSpec(),
				"state":       "enabled",
				"updatedAt":   "2026-01-02T15:04:05.123456Z",
			},
		},
	}
}

func logPipelineExampleSpec() map[string]any {
	return map[string]any{
		"operators": []any{
			map[string]any{
				"name":    "parse-body",
				"enabled": true,
				"config": map[string]any{
					"kind": "json",
					"spec": map[string]any{"parseFrom": map[string]any{"name": "", "fieldContext": "body"}, "parseTo": map[string]any{"name": "", "fieldContext": "attribute"}, "enableFlattening": false, "enablePaths": false, "pathPrefix": "", "mapping": map[string]any{}},
				},
			},
		},
	}
}
