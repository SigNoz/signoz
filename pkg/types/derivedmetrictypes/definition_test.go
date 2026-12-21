package derivedmetrictypes_test

import (
	"database/sql/driver"
	"encoding/json"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/SigNoz/signoz/pkg/types/derivedmetrictypes"
	qbtypes "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

func TestPostableDefinitionUnmarshalJSON(t *testing.T) {
	testCases := []struct {
		name                 string
		requestJSON          string
		expectedAggregation  derivedmetrictypes.Aggregation
		expectedLabels       []string
		expectedErrorMessage string
	}{
		{
			name:                "Count_Valid",
			requestJSON:         `{"name": "signoz.derived.payments.failures", "signal": "logs", "filter": {"expression": "service.name = 'payments' AND severity_text = 'ERROR'"}, "aggregation": {"kind": "count", "spec": {}}, "labels": ["reason", "provider"]}`,
			expectedAggregation: derivedmetrictypes.Aggregation{Kind: derivedmetrictypes.AggregationKindCount, Spec: derivedmetrictypes.CountSpec{}},
			expectedLabels:      []string{"reason", "provider"},
		},
		{
			name:                "Sum_Valid",
			requestJSON:         `{"name": "signoz.derived.orders.amount", "signal": "traces", "filter": {"expression": "service.name = 'orders'"}, "aggregation": {"kind": "sum", "spec": {"attribute": "order.amount"}}, "labels": []}`,
			expectedAggregation: derivedmetrictypes.Aggregation{Kind: derivedmetrictypes.AggregationKindSum, Spec: derivedmetrictypes.SumSpec{Attribute: "order.amount"}},
			expectedLabels:      []string{},
		},
		{
			name:                "Histogram_UnitNs_NoBuckets_SpanMetricsBucketsInNs",
			requestJSON:         `{"name": "signoz.derived.checkout.request.duration", "unit": "ns", "signal": "traces", "filter": {"expression": "service.name = 'checkout'"}, "aggregation": {"kind": "histogram", "spec": {"attribute": "duration_nano"}}, "labels": ["http.route"]}`,
			expectedAggregation: derivedmetrictypes.Aggregation{Kind: derivedmetrictypes.AggregationKindHistogram, Spec: derivedmetrictypes.HistogramSpec{Attribute: "duration_nano", Buckets: []float64{2e6, 4e6, 6e6, 8e6, 10e6, 50e6, 100e6, 200e6, 400e6, 800e6, 1000e6, 1400e6, 2000e6, 5000e6, 10_000e6, 15_000e6}}},
			expectedLabels:      []string{"http.route"},
		},
		{
			name:                "Histogram_UnitMs_NoBuckets_SpanMetricsBuckets",
			requestJSON:         `{"name": "signoz.derived.search.latency", "unit": "ms", "signal": "logs", "filter": {"expression": "service.name = 'search'"}, "aggregation": {"kind": "histogram", "spec": {"attribute": "latency_ms"}}, "labels": []}`,
			expectedAggregation: derivedmetrictypes.Aggregation{Kind: derivedmetrictypes.AggregationKindHistogram, Spec: derivedmetrictypes.HistogramSpec{Attribute: "latency_ms", Buckets: []float64{2, 4, 6, 8, 10, 50, 100, 200, 400, 800, 1000, 1400, 2000, 5000, 10_000, 15_000}}},
			expectedLabels:      []string{},
		},
		{
			name:                "Histogram_ExplicitBuckets_Kept",
			requestJSON:         `{"name": "signoz.derived.checkout.request.duration", "unit": "ns", "signal": "traces", "filter": {"expression": "service.name = 'checkout'"}, "aggregation": {"kind": "histogram", "spec": {"attribute": "duration_nano", "buckets": [1e6, 1e7, 1e8]}}, "labels": []}`,
			expectedAggregation: derivedmetrictypes.Aggregation{Kind: derivedmetrictypes.AggregationKindHistogram, Spec: derivedmetrictypes.HistogramSpec{Attribute: "duration_nano", Buckets: []float64{1e6, 1e7, 1e8}}},
			expectedLabels:      []string{},
		},
		{
			name:                 "Histogram_EmptyBuckets_Error",
			requestJSON:          `{"name": "signoz.derived.checkout.request.duration", "unit": "ns", "signal": "traces", "filter": {"expression": "service.name = 'checkout'"}, "aggregation": {"kind": "histogram", "spec": {"attribute": "duration_nano", "buckets": []}}, "labels": []}`,
			expectedErrorMessage: "aggregation.spec.buckets must not be empty",
		},
		{
			name:                 "Histogram_UnitBytes_NoBuckets_Error",
			requestJSON:          `{"name": "signoz.derived.upload.size", "unit": "By", "signal": "traces", "filter": {"expression": "service.name = 'uploads'"}, "aggregation": {"kind": "histogram", "spec": {"attribute": "http.request.body.size"}}}`,
			expectedErrorMessage: "aggregation.spec.buckets is required for a histogram; it may be omitted only when unit is ns, us, ms or s",
		},
		{
			name:                 "Histogram_UnsortedBuckets_Error",
			requestJSON:          `{"name": "signoz.derived.upload.size", "signal": "traces", "filter": {"expression": "service.name = 'uploads'"}, "aggregation": {"kind": "histogram", "spec": {"attribute": "http.request.body.size", "buckets": [1024, 512]}}}`,
			expectedErrorMessage: "aggregation.spec.buckets must be strictly increasing",
		},
		{
			name:                 "Histogram_DuplicateBuckets_Error",
			requestJSON:          `{"name": "signoz.derived.upload.size", "signal": "traces", "filter": {"expression": "service.name = 'uploads'"}, "aggregation": {"kind": "histogram", "spec": {"attribute": "http.request.body.size", "buckets": [512, 512]}}}`,
			expectedErrorMessage: "aggregation.spec.buckets must be strictly increasing",
		},
		{
			name:                 "Sum_WithoutAttribute_Error",
			requestJSON:          `{"name": "signoz.derived.orders.amount", "signal": "traces", "filter": {"expression": "service.name = 'orders'"}, "aggregation": {"kind": "sum", "spec": {}}}`,
			expectedErrorMessage: "aggregation.spec.attribute is required for a sum",
		},
		{
			name:                 "Sum_WithBuckets_Error",
			requestJSON:          `{"name": "signoz.derived.orders.amount", "signal": "traces", "filter": {"expression": "service.name = 'orders'"}, "aggregation": {"kind": "sum", "spec": {"attribute": "order.amount", "buckets": [10, 100]}}}`,
			expectedErrorMessage: `json: unknown field "buckets"`,
		},
		{
			name:                 "Count_WithAttribute_Error",
			requestJSON:          `{"name": "signoz.derived.orders.count", "signal": "traces", "filter": {"expression": "service.name = 'orders'"}, "aggregation": {"kind": "count", "spec": {"attribute": "order.amount"}}}`,
			expectedErrorMessage: `json: unknown field "attribute"`,
		},
		{
			name:                 "Count_WithoutSpec_Error",
			requestJSON:          `{"name": "signoz.derived.orders.count", "signal": "traces", "filter": {"expression": "service.name = 'orders'"}, "aggregation": {"kind": "count"}}`,
			expectedErrorMessage: "aggregation.spec is required",
		},
		{
			name:                 "UnknownAggregationKind_Error",
			requestJSON:          `{"name": "signoz.derived.orders.count", "signal": "traces", "filter": {"expression": "service.name = 'orders'"}, "aggregation": {"kind": "gauge", "spec": {}}}`,
			expectedErrorMessage: `aggregation.kind must be one of "count", "sum" or "histogram"`,
		},
		{
			name:                 "MissingAggregation_Error",
			requestJSON:          `{"name": "signoz.derived.orders.count", "signal": "traces", "filter": {"expression": "service.name = 'orders'"}}`,
			expectedErrorMessage: "aggregation is required",
		},
		{
			name:                 "UnknownField_Error",
			requestJSON:          `{"name": "signoz.derived.orders.count", "signal": "traces", "filter": {"expression": "service.name = 'orders'"}, "measure": {"type": "count"}}`,
			expectedErrorMessage: `json: unknown field "measure"`,
		},
		{
			name:                 "SignalMetrics_Error",
			requestJSON:          `{"name": "signoz.derived.orders.count", "signal": "metrics", "filter": {"expression": "service.name = 'orders'"}, "aggregation": {"kind": "count", "spec": {}}}`,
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
			name:                "NameUnderscoreSegments_Valid",
			requestJSON:         `{"name": "signoz.derived.checkout_v2.request_count", "signal": "traces", "filter": {"expression": ""}, "aggregation": {"kind": "count", "spec": {}}, "labels": []}`,
			expectedAggregation: derivedmetrictypes.Aggregation{Kind: derivedmetrictypes.AggregationKindCount, Spec: derivedmetrictypes.CountSpec{}},
			expectedLabels:      []string{},
		},
		{
			name:                 "MissingFilter_Error",
			requestJSON:          `{"name": "signoz.derived.orders.count", "signal": "traces", "aggregation": {"kind": "count", "spec": {}}, "labels": []}`,
			expectedErrorMessage: "filter is required",
		},
		{
			name:                 "NullFilter_Error",
			requestJSON:          `{"name": "signoz.derived.orders.count", "signal": "traces", "filter": null, "aggregation": {"kind": "count", "spec": {}}, "labels": []}`,
			expectedErrorMessage: "filter is required",
		},
		{
			name:                 "MissingLabels_Error",
			requestJSON:          `{"name": "signoz.derived.orders.count", "signal": "traces", "filter": {"expression": ""}, "aggregation": {"kind": "count", "spec": {}}}`,
			expectedErrorMessage: "labels is required; send [] for none",
		},
		{
			name:                 "NullLabels_Error",
			requestJSON:          `{"name": "signoz.derived.orders.count", "signal": "traces", "filter": {"expression": ""}, "aggregation": {"kind": "count", "spec": {}}, "labels": null}`,
			expectedErrorMessage: "labels is required; send [] for none",
		},
		{
			name:                 "EmptyLabel_Error",
			requestJSON:          `{"name": "signoz.derived.payments.failures", "signal": "logs", "filter": {"expression": ""}, "aggregation": {"kind": "count", "spec": {}}, "labels": ["reason", ""]}`,
			expectedErrorMessage: "labels must not contain an empty key",
		},
		{
			name:                 "DuplicateLabel_Error",
			requestJSON:          `{"name": "signoz.derived.payments.failures", "signal": "logs", "filter": {"expression": ""}, "aggregation": {"kind": "count", "spec": {}}, "labels": ["reason", "provider", "reason"]}`,
			expectedErrorMessage: `labels contains "reason" more than once`,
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
	postable := &derivedmetrictypes.PostableDefinition{
		Name:        "signoz.derived.payments.failures",
		Signal:      telemetrytypes.SignalLogs,
		Filter:      &qbtypes.Filter{Expression: "service.name = 'payments'"},
		Aggregation: derivedmetrictypes.Aggregation{Kind: derivedmetrictypes.AggregationKindCount, Spec: derivedmetrictypes.CountSpec{}},
		Labels:      []string{"service.name"},
	}

	definition, err := postable.ToDefinition(orgID, "ops@example.com", "resource['service.name'] == 'payments'", "1", []string{"resource.service.name"})
	require.NoError(t, err)

	assert.Equal(t, orgID, definition.OrgID)
	assert.Equal(t, postable.Name, definition.Name)
	assert.Equal(t, *postable.Filter, definition.Filter)
	assert.Equal(t, postable.Aggregation, definition.Aggregation)
	assert.Equal(t, derivedmetrictypes.LabelList{"service.name"}, definition.Labels)
	assert.Equal(t, derivedmetrictypes.LabelList{"resource.service.name"}, definition.ResolvedLabels)
	assert.Equal(t, "resource['service.name'] == 'payments'", definition.FilterProgram)
	assert.Equal(t, "1", definition.ValueProgram)
	assert.Equal(t, "ops@example.com", definition.CreatedBy)
	assert.Nil(t, definition.DeletedAt)

	_, err = postable.ToDefinition(orgID, "ops@example.com", "resource['service.name'] == 'payments'", "1", []string{"resource.service.name", "resource.service.name"})
	assert.EqualError(t, err, `labels contains "resource.service.name" more than once`)
}

func TestDefinitionEchoesPostable(t *testing.T) {
	testCases := []struct {
		name           string
		requestJSON    string
		resolvedLabels []string
	}{
		{
			name:           "EmptyStrings_EmptyLabels",
			requestJSON:    `{"name": "signoz.derived.orders.count", "description": "", "unit": "", "signal": "traces", "filter": {"expression": ""}, "aggregation": {"kind": "count", "spec": {}}, "labels": []}`,
			resolvedLabels: []string{},
		},
		{
			name:           "Labels_AsSent_NotResolved",
			requestJSON:    `{"name": "signoz.derived.checkout.requests", "description": "Checkout requests by route", "unit": "{request}", "signal": "traces", "filter": {"expression": "service.name = 'checkout'"}, "aggregation": {"kind": "sum", "spec": {"attribute": "http.request.count"}}, "labels": ["http.route", "service.name"]}`,
			resolvedLabels: []string{"attribute.http.route", "resource.service.name"},
		},
		{
			name:           "Histogram_ExplicitBuckets",
			requestJSON:    `{"name": "signoz.derived.upload.size", "description": "Upload sizes", "unit": "By", "signal": "logs", "filter": {"expression": "body CONTAINS 'upload'"}, "aggregation": {"kind": "histogram", "spec": {"attribute": "upload.size", "buckets": [1024, 1048576, 1073741824]}}, "labels": []}`,
			resolvedLabels: []string{},
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			var postable derivedmetrictypes.PostableDefinition
			require.NoError(t, json.Unmarshal([]byte(testCase.requestJSON), &postable))
			definition, err := postable.ToDefinition(valuer.GenerateUUID(), "ops@example.com", "true", "1", testCase.resolvedLabels)
			require.NoError(t, err)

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
	postable := &derivedmetrictypes.PostableDefinition{
		Name:        "signoz.derived.payments.failures",
		Signal:      telemetrytypes.SignalLogs,
		Filter:      &qbtypes.Filter{Expression: "service.name = 'payments'"},
		Aggregation: derivedmetrictypes.Aggregation{Kind: derivedmetrictypes.AggregationKindCount, Spec: derivedmetrictypes.CountSpec{}},
		Labels:      []string{},
	}
	definition, err := postable.ToDefinition(valuer.GenerateUUID(), "ops@example.com", "resource['service.name'] == 'payments'", "1", []string{})
	require.NoError(t, err)

	require.NoError(t, definition.MarkDeleted("oncall@example.com"))
	require.NotNil(t, definition.DeletedAt)
	assert.Equal(t, *definition.DeletedAt, definition.UpdatedAt)
	assert.Equal(t, "oncall@example.com", definition.UpdatedBy)
	assert.Equal(t, "ops@example.com", definition.CreatedBy)

	err = definition.MarkDeleted("oncall@example.com")
	assert.EqualError(t, err, `no active derived metric "signoz.derived.payments.failures"`)
}

func TestLabelListValueScanRoundTrip(t *testing.T) {
	testCases := []struct {
		name           string
		labels         derivedmetrictypes.LabelList
		expectedValue  driver.Value
		expectedLabels derivedmetrictypes.LabelList
	}{
		{
			name:           "Nil_EmptyArray",
			labels:         nil,
			expectedValue:  "[]",
			expectedLabels: derivedmetrictypes.LabelList{},
		},
		{
			name:           "Keys",
			labels:         derivedmetrictypes.LabelList{"resource.service.name", "attribute.http.route"},
			expectedValue:  `["resource.service.name","attribute.http.route"]`,
			expectedLabels: derivedmetrictypes.LabelList{"resource.service.name", "attribute.http.route"},
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			value, err := testCase.labels.Value()
			require.NoError(t, err)
			assert.Equal(t, testCase.expectedValue, value)

			var scanned derivedmetrictypes.LabelList
			require.NoError(t, scanned.Scan(value))
			assert.Equal(t, testCase.expectedLabels, scanned)
		})
	}
}
