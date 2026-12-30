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
				"filter":      "resource['service.name'] = 'checkout' AND kind_string = 'Server'",
				"aggregation": map[string]any{"kind": "histogram", "spec": map[string]any{"value": "duration_nano"}},
				"labels":      map[string]any{"attributes": []any{"http.route", "http.status_code"}, "resource": []any{}},
			},
		},
		{
			Name:        "count",
			Summary:     "Payment failures by reason",
			Description: "A count of error log lines from the payments service, split by reason and provider.",
			Value: map[string]any{
				"name":        "signoz.derived.payments.failures",
				"signal":      "logs",
				"filter":      "resource['service.name'] = 'payments' AND severity_text = 'ERROR' AND lower(body) CONTAINS 'payment failed'",
				"aggregation": map[string]any{"kind": "count", "spec": map[string]any{}},
				"labels":      map[string]any{"attributes": []any{"reason", "provider"}, "resource": []any{}},
			},
		},
	}
}
