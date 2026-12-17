package signozapiserver

import "github.com/SigNoz/signoz/pkg/http/handler"

func postableLogsPipelineExamples() []handler.OpenAPIExample {
	return []handler.OpenAPIExample{
		{
			Name:        "parse_json_body",
			Summary:     "Parse a JSON body",
			Description: "Parses the body of the logs of one service into attributes. The server derives the name from displayName.",
			Value: map[string]any{
				"generateName": true,
				"displayName":  "Checkout JSON logs",
				"filter":       `resource["service.name"] == "checkout"`,
				"spec":         logsPipelineExampleSpec(),
			},
		},
	}
}

func updatableLogsPipelineExamples() []handler.OpenAPIExample {
	return []handler.OpenAPIExample{
		{
			Name:        "replace_filter",
			Summary:     "Change the filter",
			Description: "Every field is replaced, so the spec is sent again unchanged. updatedAt comes from the pipeline that was read.",
			Value: map[string]any{
				"displayName": "Checkout JSON logs",
				"filter":      `resource["service.name"] == "checkout-v2"`,
				"spec":        logsPipelineExampleSpec(),
				"updatedAt":   "2026-01-02T15:04:05.123456Z",
			},
		},
	}
}

func logsPipelineExampleSpec() map[string]any {
	return map[string]any{
		"description": "Moves the fields of the JSON body to attributes.",
		"operators": []any{
			map[string]any{
				"type":    "json_parser",
				"name":    "parse-body",
				"enabled": true,
				"spec":    map[string]any{"parse_from": "body", "parse_to": "attributes"},
			},
		},
	}
}
