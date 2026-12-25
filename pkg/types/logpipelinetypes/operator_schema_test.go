package logpipelinetypes

import (
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"github.com/swaggest/openapi-go/openapi3"
)

func TestOperatorDiscriminatorMappingResolves(t *testing.T) {
	reflector := openapi3.NewReflector()
	operation, err := reflector.NewOperationContext("POST", "/operators")
	require.NoError(t, err)
	operation.AddReqStructure(LogPipelineSpec{})
	require.NoError(t, reflector.AddOperation(operation))

	schemas := reflector.Spec.Components.Schemas.MapOfSchemaOrRefValues
	envelope, ok := schemas["LogpipelinetypesOperatorEnvelope"]
	require.True(t, ok)
	require.NotNil(t, envelope.Schema)

	marker, ok := envelope.Schema.MapOfAnything["x-signoz-discriminator"].(map[string]any)
	require.True(t, ok)
	assert.Equal(t, "kind", marker["propertyName"])

	mapping, ok := marker["mapping"].(map[string]string)
	require.True(t, ok)

	testCases := []struct {
		name         string
		operatorKind OperatorKind
		schema       string
	}{
		{name: "GrokParser", operatorKind: OperatorKindGrokParser, schema: "LogpipelinetypesOperatorGrokParser"},
		{name: "RegexParser", operatorKind: OperatorKindRegexParser, schema: "LogpipelinetypesOperatorRegexParser"},
		{name: "JSONParser", operatorKind: OperatorKindJSONParser, schema: "LogpipelinetypesOperatorJSONParser"},
		{name: "TraceParser", operatorKind: OperatorKindTraceParser, schema: "LogpipelinetypesOperatorTraceParser"},
		{name: "TimeParser", operatorKind: OperatorKindTimeParser, schema: "LogpipelinetypesOperatorTimeParser"},
		{name: "SeverityParser", operatorKind: OperatorKindSeverityParser, schema: "LogpipelinetypesOperatorSeverityParser"},
		{name: "Add", operatorKind: OperatorKindAdd, schema: "LogpipelinetypesOperatorAdd"},
		{name: "Remove", operatorKind: OperatorKindRemove, schema: "LogpipelinetypesOperatorRemove"},
		{name: "Move", operatorKind: OperatorKindMove, schema: "LogpipelinetypesOperatorMove"},
		{name: "Copy", operatorKind: OperatorKindCopy, schema: "LogpipelinetypesOperatorCopy"},
		{name: "Retain", operatorKind: OperatorKindRetain, schema: "LogpipelinetypesOperatorRetain"},
	}
	require.Len(t, testCases, len(registeredOperators), "every registered operator needs a case")
	assert.Len(t, mapping, len(registeredOperators))
	assert.Len(t, envelope.Schema.OneOf, len(registeredOperators))

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			assert.Equal(t, "#/components/schemas/"+testCase.schema, mapping[testCase.operatorKind.StringValue()])

			variant, ok := schemas[testCase.schema]
			require.True(t, ok)
			require.NotNil(t, variant.Schema)
			assert.Equal(t, []any{testCase.operatorKind.StringValue()}, variant.Schema.Properties["kind"].Schema.Enum)
		})
	}
}
