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
		{name: "Grok", operatorKind: OperatorKindGrok, schema: "LogpipelinetypesOperatorGrok"},
		{name: "Regex", operatorKind: OperatorKindRegex, schema: "LogpipelinetypesOperatorRegex"},
		{name: "JSON", operatorKind: OperatorKindJSON, schema: "LogpipelinetypesOperatorJSON"},
		{name: "Trace", operatorKind: OperatorKindTrace, schema: "LogpipelinetypesOperatorTrace"},
		{name: "Time", operatorKind: OperatorKindTime, schema: "LogpipelinetypesOperatorTime"},
		{name: "Severity", operatorKind: OperatorKindSeverity, schema: "LogpipelinetypesOperatorSeverity"},
		{name: "Add", operatorKind: OperatorKindAdd, schema: "LogpipelinetypesOperatorAdd"},
		{name: "Remove", operatorKind: OperatorKindRemove, schema: "LogpipelinetypesOperatorRemove"},
		{name: "Move", operatorKind: OperatorKindMove, schema: "LogpipelinetypesOperatorMove"},
		{name: "Copy", operatorKind: OperatorKindCopy, schema: "LogpipelinetypesOperatorCopy"},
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
