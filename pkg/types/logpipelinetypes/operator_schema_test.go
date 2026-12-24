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
	operator, ok := schemas["LogpipelinetypesOperatorEnvelope"]
	require.True(t, ok)
	require.NotNil(t, operator.Schema)

	marker, ok := operator.Schema.MapOfAnything["x-signoz-discriminator"].(map[string]any)
	require.True(t, ok)
	assert.Equal(t, "type", marker["propertyName"])

	mapping, ok := marker["mapping"].(map[string]string)
	require.True(t, ok)

	testCases := []struct {
		name         string
		operatorType OperatorType
		schema       string
	}{
		{name: "Remove", operatorType: OperatorTypeRemove, schema: "LogpipelinetypesOperatorRemove"},
	}
	require.Len(t, testCases, len(registeredOperators), "every registered operator needs a case")
	assert.Len(t, mapping, len(registeredOperators))
	assert.Len(t, operator.Schema.OneOf, len(registeredOperators))

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			assert.Equal(t, "#/components/schemas/"+testCase.schema, mapping[testCase.operatorType.StringValue()])

			variant, ok := schemas[testCase.schema]
			require.True(t, ok)
			require.NotNil(t, variant.Schema)
			assert.Equal(t, []any{testCase.operatorType.StringValue()}, variant.Schema.Properties["type"].Schema.Enum)
		})
	}
}
