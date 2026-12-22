package resourcefilter

import (
	"context"
	"testing"
	"time"

	"github.com/SigNoz/signoz/pkg/flagger/flaggertest"
	"github.com/SigNoz/signoz/pkg/instrumentation/instrumentationtest"
	"github.com/SigNoz/signoz/pkg/telemetryschema/tracestelemetryschema"
	qbtypes "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes/telemetrytypestest"
	"github.com/SigNoz/signoz/pkg/valuer"
	"github.com/huandu/go-sqlbuilder"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestAttachTo(t *testing.T) {
	const (
		indexOnly   = "SELECT count() FROM spans WHERE indexHint(" + fingerprintPredicate + ") AND "
		fingerprint = "SELECT count() FROM spans WHERE " + fingerprintPredicate
		service     = "(resource.`service.name`::String = ? AND resource.`service.name` IS NOT NULL)"
	)
	beforeWindow := time.Unix(0, int64(testStartNs)).Add(-time.Hour)
	insideWindow := time.Unix(0, int64(testStartNs)).Add(time.Hour)

	testCases := []struct {
		name         string
		expression   string
		variables    map[string]qbtypes.VariableItem
		jsonRelease  time.Time
		expected     string
		expectedArgs []any
	}{
		{name: "Equal", expression: "service.name = 'cart'", expected: indexOnly + service, expectedArgs: []any{"cart"}},
		{
			name:         "In",
			expression:   "service.name IN ('cart', 'ads')",
			expected:     indexOnly + "((resource.`service.name`::String = ? OR resource.`service.name`::String = ?) AND resource.`service.name` IS NOT NULL)",
			expectedArgs: []any{"cart", "ads"},
		},
		{
			name:         "Variable",
			expression:   "service.name = $svc",
			variables:    map[string]qbtypes.VariableItem{"svc": {Value: "cart"}},
			expected:     indexOnly + service,
			expectedArgs: []any{"cart"},
		},
		{name: "AttributeTermIsLeftOut", expression: "service.name = 'cart' AND http.request.method = 'GET'", expected: indexOnly + service, expectedArgs: []any{"cart"}},
		{name: "ValueWithNot", expression: "service.name = 'a NOT b'", expected: indexOnly + service, expectedArgs: []any{"a NOT b"}},
		{name: "ValueWithDollar", expression: "service.name = '$1'", expected: indexOnly + service, expectedArgs: []any{"$1"}},
		{name: "NotEqual", expression: "service.name != 'cart'", expected: fingerprint},
		{name: "NotIn", expression: "service.name NOT IN ('cart')", expected: fingerprint},
		{name: "Not", expression: "NOT service.name = 'cart'", expected: fingerprint},
		{name: "Like", expression: "service.name LIKE 'cart%'", expected: fingerprint},
		{name: "Exists", expression: "service.name EXISTS", expected: fingerprint},
		{name: "NumberValue", expression: "service.name = 5", expected: fingerprint},
		{name: "EqualWithUnsupportedTerm", expression: "service.name = 'cart' AND host.name LIKE 'a%'", expected: fingerprint},
		{name: "WindowReadsMapColumn", expression: "service.name = 'cart'", jsonRelease: insideWindow, expected: fingerprint},
		{name: "OnlyAttributes", expression: "http.request.method = 'GET'", expected: "SELECT count() FROM spans"},
		{name: "ResourceOrAttribute", expression: "service.name = 'cart' OR http.request.method = 'GET'", expected: "SELECT count() FROM spans"},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			jsonRelease := testCase.jsonRelease
			if jsonRelease.IsZero() {
				jsonRelease = beforeWindow
			}
			metadataStore := telemetrytypestest.NewMockMetadataStore()
			metadataStore.KeysMap = buildTestFieldKeyMap(telemetrytypes.SignalTraces)
			for _, keys := range metadataStore.KeysMap {
				for _, key := range keys {
					if key.FieldContext == telemetrytypes.FieldContextResource {
						key.Evolutions = tracestelemetryschema.MockEvolutionData(jsonRelease)
					}
				}
			}
			resolver := NewResolver[qbtypes.TraceAggregation](
				instrumentationtest.New().ToProviderSettings(),
				"signoz_traces",
				"distributed_traces_v3_resource",
				telemetrytypes.SignalTraces,
				telemetrytypes.SourceUnspecified,
				metadataStore,
				nil,
				flaggertest.New(t),
				nil,
				0,
			)
			sb := sqlbuilder.NewSelectBuilder()
			sb.Select("count()").From("spans")
			query := qbtypes.QueryBuilderQuery[qbtypes.TraceAggregation]{
				Signal: telemetrytypes.SignalTraces,
				Filter: &qbtypes.Filter{Expression: testCase.expression},
			}

			stmt, err := resolver.AttachTo(context.Background(), valuer.UUID{}, sb, tracestelemetryschema.NewStorage(nil), query, testStartNs, testEndNs, testCase.variables)
			require.NoError(t, err)

			actual, args := sb.BuildWithFlavor(sqlbuilder.ClickHouse)
			assert.Equal(t, testCase.expected, actual)
			assert.Equal(t, testCase.expectedArgs, args)
			assert.Equal(t, testCase.expected == "SELECT count() FROM spans", stmt == nil)
		})
	}
}
