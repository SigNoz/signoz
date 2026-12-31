package derivedmetrictypes_test

import (
	"encoding/json"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/SigNoz/signoz/pkg/types/derivedmetrictypes"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

func TestPostableDefinitionUnmarshalJSON(t *testing.T) {
	testCases := []struct {
		name                 string
		requestJSON          string
		expectedAggregation  derivedmetrictypes.Aggregation
		expectedLabels       derivedmetrictypes.Labels
		expectedErrorMessage string
	}{
		{
			name:                "Count_Valid",
			requestJSON:         `{"name": "signoz.derived.payments.failures", "signal": "logs", "filter": "resource['service.name'] = 'payments' AND severity_text = 'ERROR'", "aggregation": {"kind": "count", "spec": {}}, "labels": {"attributes": ["reason", "provider"], "resource": []}}`,
			expectedAggregation: derivedmetrictypes.Aggregation{Kind: derivedmetrictypes.AggregationKindCount, Spec: derivedmetrictypes.CountSpec{}},
			expectedLabels:      derivedmetrictypes.Labels{Attributes: []string{"reason", "provider"}, Resource: []string{}},
		},
		{
			name:                "Sum_Valid",
			requestJSON:         `{"name": "signoz.derived.orders.amount", "signal": "traces", "filter": "resource['service.name'] = 'orders'", "aggregation": {"kind": "sum", "spec": {"value": "float(attributes['order.amount'])"}}, "labels": {"attributes": [], "resource": ["service.name"]}}`,
			expectedAggregation: derivedmetrictypes.Aggregation{Kind: derivedmetrictypes.AggregationKindSum, Spec: derivedmetrictypes.SumSpec{Value: "float(attributes['order.amount'])"}},
			expectedLabels:      derivedmetrictypes.Labels{Attributes: []string{}, Resource: []string{"service.name"}},
		},
		{
			name:                "Histogram_UnitNs_NoBuckets_SpanMetricsBucketsInNs",
			requestJSON:         `{"name": "signoz.derived.checkout.request.duration", "unit": "ns", "signal": "traces", "filter": "kind_string = 'Server'", "aggregation": {"kind": "histogram", "spec": {"value": "duration_nano"}}, "labels": {"attributes": ["http.route"], "resource": []}}`,
			expectedAggregation: derivedmetrictypes.Aggregation{Kind: derivedmetrictypes.AggregationKindHistogram, Spec: derivedmetrictypes.HistogramSpec{Value: "duration_nano", Buckets: []float64{2e6, 4e6, 6e6, 8e6, 10e6, 50e6, 100e6, 200e6, 400e6, 800e6, 1000e6, 1400e6, 2000e6, 5000e6, 10_000e6, 15_000e6}}},
			expectedLabels:      derivedmetrictypes.Labels{Attributes: []string{"http.route"}, Resource: []string{}},
		},
		{
			name:                "Histogram_UnitMs_NoBuckets_SpanMetricsBuckets",
			requestJSON:         `{"name": "signoz.derived.search.latency", "unit": "ms", "signal": "logs", "filter": "resource['service.name'] = 'search'", "aggregation": {"kind": "histogram", "spec": {"value": "float(attributes['latency_ms'])"}}, "labels": {"attributes": [], "resource": []}}`,
			expectedAggregation: derivedmetrictypes.Aggregation{Kind: derivedmetrictypes.AggregationKindHistogram, Spec: derivedmetrictypes.HistogramSpec{Value: "float(attributes['latency_ms'])", Buckets: []float64{2, 4, 6, 8, 10, 50, 100, 200, 400, 800, 1000, 1400, 2000, 5000, 10_000, 15_000}}},
			expectedLabels:      derivedmetrictypes.Labels{Attributes: []string{}, Resource: []string{}},
		},
		{
			name:                "Histogram_ExplicitBuckets_Kept",
			requestJSON:         `{"name": "signoz.derived.checkout.request.duration", "unit": "ns", "signal": "traces", "filter": "", "aggregation": {"kind": "histogram", "spec": {"value": "duration_nano", "buckets": [1e6, 1e7, 1e8]}}, "labels": {"attributes": [], "resource": []}}`,
			expectedAggregation: derivedmetrictypes.Aggregation{Kind: derivedmetrictypes.AggregationKindHistogram, Spec: derivedmetrictypes.HistogramSpec{Value: "duration_nano", Buckets: []float64{1e6, 1e7, 1e8}}},
			expectedLabels:      derivedmetrictypes.Labels{Attributes: []string{}, Resource: []string{}},
		},
		{
			name:                 "Histogram_EmptyBuckets_Error",
			requestJSON:          `{"name": "signoz.derived.checkout.request.duration", "unit": "ns", "signal": "traces", "filter": "", "aggregation": {"kind": "histogram", "spec": {"value": "duration_nano", "buckets": []}}, "labels": {"attributes": [], "resource": []}}`,
			expectedErrorMessage: "aggregation.spec.buckets must not be empty",
		},
		{
			name:                 "Histogram_UnitBytes_NoBuckets_Error",
			requestJSON:          `{"name": "signoz.derived.upload.size", "unit": "By", "signal": "traces", "filter": "", "aggregation": {"kind": "histogram", "spec": {"value": "float(attributes['http.request.body.size'])"}}}`,
			expectedErrorMessage: "aggregation.spec.buckets is required for a histogram; it may be omitted only when unit is ns, us, ms or s",
		},
		{
			name:                 "Histogram_UnsortedBuckets_Error",
			requestJSON:          `{"name": "signoz.derived.upload.size", "signal": "traces", "filter": "", "aggregation": {"kind": "histogram", "spec": {"value": "float(attributes['http.request.body.size'])", "buckets": [1024, 512]}}}`,
			expectedErrorMessage: "aggregation.spec.buckets must be strictly increasing",
		},
		{
			name:                 "Histogram_DuplicateBuckets_Error",
			requestJSON:          `{"name": "signoz.derived.upload.size", "signal": "traces", "filter": "", "aggregation": {"kind": "histogram", "spec": {"value": "float(attributes['http.request.body.size'])", "buckets": [512, 512]}}}`,
			expectedErrorMessage: "aggregation.spec.buckets must be strictly increasing",
		},
		{
			name:                 "Sum_WithoutValue_Error",
			requestJSON:          `{"name": "signoz.derived.orders.amount", "signal": "traces", "filter": "", "aggregation": {"kind": "sum", "spec": {}}}`,
			expectedErrorMessage: "aggregation.spec.value is required for a sum",
		},
		{
			name:                 "Sum_UnknownName_Error",
			requestJSON:          `{"name": "signoz.derived.orders.amount", "signal": "traces", "filter": "", "aggregation": {"kind": "sum", "spec": {"value": "amount"}}, "labels": {"attributes": [], "resource": []}}`,
			expectedErrorMessage: "aggregation.spec.value: unknown name amount at 1:1",
		},
		{
			name:                 "Sum_WithBuckets_Error",
			requestJSON:          `{"name": "signoz.derived.orders.amount", "signal": "traces", "filter": "", "aggregation": {"kind": "sum", "spec": {"value": "float(attributes['order.amount'])", "buckets": [10, 100]}}}`,
			expectedErrorMessage: `json: unknown field "buckets"`,
		},
		{
			name:                 "Count_WithValue_Error",
			requestJSON:          `{"name": "signoz.derived.orders.count", "signal": "traces", "filter": "", "aggregation": {"kind": "count", "spec": {"value": "1"}}}`,
			expectedErrorMessage: `json: unknown field "value"`,
		},
		{
			name:                 "Count_WithoutSpec_Error",
			requestJSON:          `{"name": "signoz.derived.orders.count", "signal": "traces", "filter": "", "aggregation": {"kind": "count"}}`,
			expectedErrorMessage: "aggregation.spec is required",
		},
		{
			name:                 "UnknownAggregationKind_Error",
			requestJSON:          `{"name": "signoz.derived.orders.count", "signal": "traces", "filter": "", "aggregation": {"kind": "gauge", "spec": {}}}`,
			expectedErrorMessage: `aggregation.kind must be one of "count", "sum" or "histogram"`,
		},
		{
			name:                 "MissingAggregation_Error",
			requestJSON:          `{"name": "signoz.derived.orders.count", "signal": "traces", "filter": ""}`,
			expectedErrorMessage: "aggregation is required",
		},
		{
			name:                 "UnknownField_Error",
			requestJSON:          `{"name": "signoz.derived.orders.count", "signal": "traces", "filter": "", "measure": {"type": "count"}}`,
			expectedErrorMessage: `json: unknown field "measure"`,
		},
		{
			name:                 "SignalMetrics_Error",
			requestJSON:          `{"name": "signoz.derived.orders.count", "signal": "metrics", "filter": "", "aggregation": {"kind": "count", "spec": {}}}`,
			expectedErrorMessage: `signal must be "traces" or "logs"`,
		},
		{
			name:                 "NameWithoutPrefix_Error",
			requestJSON:          `{"name": "checkout.request.duration", "signal": "traces", "aggregation": {"kind": "count", "spec": {}}}`,
			expectedErrorMessage: `name must start with "signoz.derived."`,
		},
		{
			name:                 "NameEmptyAfterPrefix_Error",
			requestJSON:          `{"name": "signoz.derived.", "signal": "traces", "aggregation": {"kind": "count", "spec": {}}}`,
			expectedErrorMessage: `name after "signoz.derived." must be lowercase letters and digits in segments separated by . or _, starting with a letter`,
		},
		{
			name:                 "NameUppercase_Error",
			requestJSON:          `{"name": "signoz.derived.Checkout.requests", "signal": "traces", "aggregation": {"kind": "count", "spec": {}}}`,
			expectedErrorMessage: `name after "signoz.derived." must be lowercase letters and digits in segments separated by . or _, starting with a letter`,
		},
		{
			name:                 "NameLeadingDigit_Error",
			requestJSON:          `{"name": "signoz.derived.2xx.requests", "signal": "traces", "aggregation": {"kind": "count", "spec": {}}}`,
			expectedErrorMessage: `name after "signoz.derived." must be lowercase letters and digits in segments separated by . or _, starting with a letter`,
		},
		{
			name:                 "NameTrailingSeparator_Error",
			requestJSON:          `{"name": "signoz.derived.checkout.requests_", "signal": "traces", "aggregation": {"kind": "count", "spec": {}}}`,
			expectedErrorMessage: `name after "signoz.derived." must be lowercase letters and digits in segments separated by . or _, starting with a letter`,
		},
		{
			name:                 "NameWithHyphen_Error",
			requestJSON:          `{"name": "signoz.derived.checkout-requests", "signal": "traces", "aggregation": {"kind": "count", "spec": {}}}`,
			expectedErrorMessage: `name after "signoz.derived." must be lowercase letters and digits in segments separated by . or _, starting with a letter`,
		},
		{
			name:                "NameUnderscoreSegments_EmptyFilter_Valid",
			requestJSON:         `{"name": "signoz.derived.checkout_v2.request_count", "signal": "traces", "filter": "", "aggregation": {"kind": "count", "spec": {}}, "labels": {"attributes": [], "resource": []}}`,
			expectedAggregation: derivedmetrictypes.Aggregation{Kind: derivedmetrictypes.AggregationKindCount, Spec: derivedmetrictypes.CountSpec{}},
			expectedLabels:      derivedmetrictypes.Labels{Attributes: []string{}, Resource: []string{}},
		},
		{
			name:                 "MissingFilter_Error",
			requestJSON:          `{"name": "signoz.derived.orders.count", "signal": "traces", "aggregation": {"kind": "count", "spec": {}}, "labels": {"attributes": [], "resource": []}}`,
			expectedErrorMessage: `filter is required; send "" to match every span or log record`,
		},
		{
			name:                 "NullFilter_Error",
			requestJSON:          `{"name": "signoz.derived.orders.count", "signal": "traces", "filter": null, "aggregation": {"kind": "count", "spec": {}}, "labels": {"attributes": [], "resource": []}}`,
			expectedErrorMessage: `filter is required; send "" to match every span or log record`,
		},
		{
			name:                 "Filter_UnknownName_Error",
			requestJSON:          `{"name": "signoz.derived.orders.count", "signal": "traces", "filter": "kind = 'Server'", "aggregation": {"kind": "count", "spec": {}}, "labels": {"attributes": [], "resource": []}}`,
			expectedErrorMessage: "filter: unknown name kind at 1:1",
		},
		{
			name:                 "Filter_LogFieldOnTraces_Error",
			requestJSON:          `{"name": "signoz.derived.orders.count", "signal": "traces", "filter": "body CONTAINS 'timeout'", "aggregation": {"kind": "count", "spec": {}}, "labels": {"attributes": [], "resource": []}}`,
			expectedErrorMessage: "filter: unknown name body at 1:1",
		},
		{
			name:                 "Filter_NotBool_Error",
			requestJSON:          `{"name": "signoz.derived.orders.count", "signal": "traces", "filter": "duration_nano", "aggregation": {"kind": "count", "spec": {}}, "labels": {"attributes": [], "resource": []}}`,
			expectedErrorMessage: "filter: expected bool, but got uint64",
		},
		{
			name:                 "Filter_TrailingAnd_Error",
			requestJSON:          `{"name": "signoz.derived.orders.count", "signal": "traces", "filter": "resource['service.name'] = 'checkout' AND", "aggregation": {"kind": "count", "spec": {}}, "labels": {"attributes": [], "resource": []}}`,
			expectedErrorMessage: "filter: unexpected token EOF at 1:41",
		},
		{
			name:                 "MissingLabels_Error",
			requestJSON:          `{"name": "signoz.derived.orders.count", "signal": "traces", "filter": "", "aggregation": {"kind": "count", "spec": {}}}`,
			expectedErrorMessage: `labels is required; send {"attributes": [], "resource": []} for none`,
		},
		{
			name:                 "NullLabels_Error",
			requestJSON:          `{"name": "signoz.derived.orders.count", "signal": "traces", "filter": "", "aggregation": {"kind": "count", "spec": {}}, "labels": null}`,
			expectedErrorMessage: `labels is required; send {"attributes": [], "resource": []} for none`,
		},
		{
			name:                 "Labels_MissingResource_Error",
			requestJSON:          `{"name": "signoz.derived.payments.failures", "signal": "logs", "filter": "", "aggregation": {"kind": "count", "spec": {}}, "labels": {"attributes": ["reason"]}}`,
			expectedErrorMessage: "labels.resource is required; send [] for none",
		},
		{
			name:                 "Labels_NullAttributes_Error",
			requestJSON:          `{"name": "signoz.derived.payments.failures", "signal": "logs", "filter": "", "aggregation": {"kind": "count", "spec": {}}, "labels": {"attributes": null, "resource": []}}`,
			expectedErrorMessage: "labels.attributes is required; send [] for none",
		},
		{
			name:                 "Labels_EmptyKey_Error",
			requestJSON:          `{"name": "signoz.derived.payments.failures", "signal": "logs", "filter": "", "aggregation": {"kind": "count", "spec": {}}, "labels": {"attributes": ["reason", ""], "resource": []}}`,
			expectedErrorMessage: "labels.attributes must not contain an empty key",
		},
		{
			name:                 "Labels_DuplicateKey_Error",
			requestJSON:          `{"name": "signoz.derived.payments.failures", "signal": "logs", "filter": "", "aggregation": {"kind": "count", "spec": {}}, "labels": {"attributes": [], "resource": ["service.name", "host.name", "service.name"]}}`,
			expectedErrorMessage: `labels.resource contains "service.name" more than once`,
		},
		{
			name:                 "Labels_ElevenKeysAcrossMaps_Error",
			requestJSON:          `{"name": "signoz.derived.payments.failures", "signal": "logs", "filter": "", "aggregation": {"kind": "count", "spec": {}}, "labels": {"attributes": ["a1", "a2", "a3", "a4", "a5", "a6"], "resource": ["r1", "r2", "r3", "r4", "r5"]}}`,
			expectedErrorMessage: "labels takes at most 10 keys across attributes and resource, got 11",
		},
		{
			name:                 "Labels_UnknownMap_Error",
			requestJSON:          `{"name": "signoz.derived.payments.failures", "signal": "logs", "filter": "", "aggregation": {"kind": "count", "spec": {}}, "labels": {"attributes": [], "resource": [], "scope": []}}`,
			expectedErrorMessage: `json: unknown field "scope"`,
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			var postable derivedmetrictypes.PostableDefinition
			err := json.Unmarshal([]byte(testCase.requestJSON), &postable)

			if testCase.expectedErrorMessage != "" {
				assert.EqualError(t, err, testCase.expectedErrorMessage)
				return
			}
			require.NoError(t, err)
			assert.Equal(t, testCase.expectedAggregation, postable.Aggregation)
			assert.Equal(t, testCase.expectedLabels, postable.Labels)
		})
	}
}

func TestPostableDefinitionToDefinition(t *testing.T) {
	orgID := valuer.GenerateUUID()
	filter := "resource['service.name'] = 'payments'"
	postable := &derivedmetrictypes.PostableDefinition{
		Name:        "signoz.derived.payments.failures",
		Signal:      telemetrytypes.SignalLogs,
		Filter:      &filter,
		Aggregation: derivedmetrictypes.Aggregation{Kind: derivedmetrictypes.AggregationKindCount, Spec: derivedmetrictypes.CountSpec{}},
		Labels:      derivedmetrictypes.Labels{Attributes: []string{"reason"}, Resource: []string{"service.name"}},
	}

	definition := postable.ToDefinition(orgID, "ops@example.com")

	assert.Equal(t, orgID, definition.OrgID)
	assert.Equal(t, postable.Name, definition.Name)
	assert.Equal(t, filter, definition.Filter)
	assert.Equal(t, postable.Aggregation, definition.Aggregation)
	assert.Equal(t, postable.Labels, definition.Labels)
	assert.Equal(t, "ops@example.com", definition.CreatedBy)
	assert.Nil(t, definition.DeletedAt)
}

func TestDefinitionEchoesPostable(t *testing.T) {
	testCases := []struct {
		name        string
		requestJSON string
	}{
		{
			name:        "EmptyStrings_EmptyLabels",
			requestJSON: `{"name": "signoz.derived.orders.count", "description": "", "unit": "", "signal": "traces", "filter": "", "aggregation": {"kind": "count", "spec": {}}, "labels": {"attributes": [], "resource": []}}`,
		},
		{
			name:        "Sum_LabelsInBothMaps",
			requestJSON: `{"name": "signoz.derived.checkout.requests", "description": "Checkout requests by route", "unit": "{request}", "signal": "traces", "filter": "resource['service.name'] = 'checkout' AND kind_string = 'Server'", "aggregation": {"kind": "sum", "spec": {"value": "float(attributes['http.request.count'])"}}, "labels": {"attributes": ["http.route"], "resource": ["service.name"]}}`,
		},
		{
			name:        "Histogram_ExplicitBuckets",
			requestJSON: `{"name": "signoz.derived.upload.size", "description": "Upload sizes", "unit": "By", "signal": "logs", "filter": "body CONTAINS 'upload'", "aggregation": {"kind": "histogram", "spec": {"value": "float(attributes['upload.size'])", "buckets": [1024, 1048576, 1073741824]}}, "labels": {"attributes": [], "resource": []}}`,
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			var postable derivedmetrictypes.PostableDefinition
			require.NoError(t, json.Unmarshal([]byte(testCase.requestJSON), &postable))
			definition := postable.ToDefinition(valuer.GenerateUUID(), "ops@example.com")

			responseJSON, err := json.Marshal(definition)
			require.NoError(t, err)
			var request, response map[string]any
			require.NoError(t, json.Unmarshal([]byte(testCase.requestJSON), &request))
			require.NoError(t, json.Unmarshal(responseJSON, &response))

			for key, value := range request {
				assert.Equal(t, value, response[key], key)
			}
		})
	}
}

func TestDefinitionMarkDeleted(t *testing.T) {
	filter := "resource['service.name'] = 'payments'"
	postable := &derivedmetrictypes.PostableDefinition{
		Name:        "signoz.derived.payments.failures",
		Signal:      telemetrytypes.SignalLogs,
		Filter:      &filter,
		Aggregation: derivedmetrictypes.Aggregation{Kind: derivedmetrictypes.AggregationKindCount, Spec: derivedmetrictypes.CountSpec{}},
		Labels:      derivedmetrictypes.Labels{Attributes: []string{}, Resource: []string{}},
	}
	definition := postable.ToDefinition(valuer.GenerateUUID(), "ops@example.com")

	require.NoError(t, definition.MarkDeleted("oncall@example.com"))
	require.NotNil(t, definition.DeletedAt)
	assert.Equal(t, *definition.DeletedAt, definition.UpdatedAt)
	assert.Equal(t, "oncall@example.com", definition.UpdatedBy)
	assert.Equal(t, "ops@example.com", definition.CreatedBy)

	err := definition.MarkDeleted("oncall@example.com")
	assert.EqualError(t, err, `no active derived metric "signoz.derived.payments.failures"`)
}
