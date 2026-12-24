package logpipelinetypes

import (
	"encoding/json"
	"strings"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"github.com/swaggest/openapi-go/openapi3"
)

type operatorSpecTestCase struct {
	name   string
	spec   string
	errors []FieldError
}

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

	marker, ok := operator.Schema.MapOfAnything[signozDiscriminatorKey].(map[string]any)
	require.True(t, ok)
	assert.Equal(t, "type", marker["propertyName"])

	mapping, ok := marker["mapping"].(map[string]string)
	require.True(t, ok)
	assert.Len(t, mapping, len(operatorVariants))
	assert.Len(t, operator.Schema.OneOf, len(operatorVariants))

	for _, operatorVariant := range operatorVariants {
		operatorType := operatorVariant.operatorType().StringValue()
		ref, ok := mapping[operatorType]
		require.True(t, ok, operatorType)

		variant, ok := schemas[strings.TrimPrefix(ref, "#/components/schemas/")]
		require.True(t, ok, "%s maps to missing schema %s", operatorType, ref)
		require.NotNil(t, variant.Schema)
		assert.Equal(t, []any{operatorType}, variant.Schema.Properties["type"].Schema.Enum)
	}
}

// runOperatorSpecTestCases decodes and validates each spec, and round-trips the valid ones.
func runOperatorSpecTestCases(t *testing.T, operatorType OperatorType, testCases []operatorSpecTestCase) {
	t.Helper()

	variant, ok := lookupVariant(operatorType)
	require.True(t, ok)

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			spec, decodeErr := variant.decode([]byte(testCase.spec))
			if decodeErr != nil {
				assert.Equal(t, testCase.errors, []FieldError{*decodeErr})
				return
			}

			assert.Equal(t, testCase.errors, spec.Validate())
			if len(testCase.errors) > 0 {
				return
			}

			raw, err := json.Marshal(spec)
			require.NoError(t, err)

			again, decodeErr := variant.decode(raw)
			require.Nil(t, decodeErr)
			assert.Equal(t, spec, again)
		})
	}
}
