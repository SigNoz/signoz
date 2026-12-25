package signozapiserver

import "github.com/SigNoz/signoz/pkg/http/handler"

func postableLogPipelineExamples() []handler.OpenAPIExample {
	return []handler.OpenAPIExample{
		{
			Name:        "drop_password",
			Summary:     "Drop an attribute",
			Description: "Removes the password attribute from the logs of one service.",
			Value: map[string]any{
				"name":        "checkout-drop-password",
				"displayName": "Checkout drop password",
				"description": "Keeps passwords out of stored logs.",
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
				"displayName": "Checkout drop password",
				"description": "Keeps passwords out of stored logs.",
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
				"name":    "drop-password",
				"enabled": true,
				"config": map[string]any{
					"kind": "remove",
					"spec": map[string]any{"field": map[string]any{"name": "password", "fieldContext": "attribute"}},
				},
			},
		},
	}
}
