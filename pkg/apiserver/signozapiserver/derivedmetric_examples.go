package signozapiserver

import "github.com/SigNoz/signoz/pkg/http/handler"

func createDerivedMetricExamples() []handler.OpenAPIExample {
	return []handler.OpenAPIExample{
		{
			Name:        "histogram",
			Summary:     "Request duration per route",
			Description: "A histogram of checkout server span durations, split by route and status code. Buckets are omitted, so the unit `ns` picks the default set.",
			Value: map[string]any{
				"name":        "signoz.derived.checkout.request.duration",
				"description": "Duration of checkout server spans, split by route and status code",
				"unit":        "ns",
				"signal":      "traces",
				"filter":      map[string]any{"expression": "service.name = 'checkout' AND kind_string = 'Server'"},
				"aggregation": map[string]any{"kind": "histogram", "spec": map[string]any{"attribute": "duration_nano"}},
				"labels":      []any{"http.route", "http.status_code"},
			},
		},
		{
			Name:        "count",
			Summary:     "Payment failures by reason",
			Description: "A count of error log lines from the payments service, split by reason and provider.",
			Value: map[string]any{
				"name":        "signoz.derived.payments.failures",
				"signal":      "logs",
				"filter":      map[string]any{"expression": "service.name = 'payments' AND severity_text = 'ERROR' AND body CONTAINS 'payment failed'"},
				"aggregation": map[string]any{"kind": "count", "spec": map[string]any{}},
				"labels":      []any{"reason", "provider"},
			},
		},
	}
}

func previewDerivedMetricExamples() []handler.OpenAPIExample {
	return []handler.OpenAPIExample{
		{
			Name:        "traces",
			Summary:     "Routes and status codes of checkout server spans",
			Description: "Counts the route and status code combinations among checkout server spans over the last hour.",
			Value: map[string]any{
				"signal": "traces",
				"filter": map[string]any{"expression": "service.name = 'checkout' AND kind_string = 'Server'"},
				"labels": []any{"http.route", "http.status_code"},
			},
		},
	}
}
