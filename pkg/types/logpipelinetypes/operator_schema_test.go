package logpipelinetypes

import (
	"strings"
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
	operator, ok := schemas["LogpipelinetypesOperator"]
	require.True(t, ok)
	require.NotNil(t, operator.Schema)

	marker, ok := operator.Schema.MapOfAnything["x-signoz-discriminator"].(map[string]any)
	require.True(t, ok)
	assert.Equal(t, "type", marker["propertyName"])

	mapping, ok := marker["mapping"].(map[string]string)
	require.True(t, ok)
	assert.Len(t, mapping, len(operatorSpecs))
	assert.Len(t, operator.Schema.OneOf, len(operatorSpecs))

	for operatorType := range operatorSpecs {
		ref, ok := mapping[operatorType.StringValue()]
		require.True(t, ok, operatorType.StringValue())

		variant, ok := schemas[strings.TrimPrefix(ref, "#/components/schemas/")]
		require.True(t, ok, "%s maps to missing schema %s", operatorType.StringValue(), ref)
		require.NotNil(t, variant.Schema)
		assert.Equal(t, []any{operatorType.StringValue()}, variant.Schema.Properties["type"].Schema.Enum)
	}
}
