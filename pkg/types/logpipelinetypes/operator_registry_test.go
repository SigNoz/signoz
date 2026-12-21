package logpipelinetypes

import (
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/SigNoz/signoz/pkg/valuer"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"github.com/swaggest/openapi-go/openapi3"
)

const operatorTestdataDir = "testdata/operators"

type operatorTestCase struct {
	Spec   json.RawMessage `json:"spec"`
	Errors []FieldError    `json:"errors"`
}

func TestOperatorDefinitionsHaveTestCases(t *testing.T) {
	for _, definition := range Definitions() {
		t.Run(definition.Type().StringValue(), func(t *testing.T) {
			testCases := readOperatorTestCases(t, definition.Type().StringValue())

			valid, invalid := 0, 0
			for _, testCase := range testCases {
				if len(testCase.Errors) == 0 {
					valid++
				} else {
					invalid++
				}
			}
			assert.Positive(t, valid, "needs a case with no errors")
			assert.Positive(t, invalid, "needs a case with errors")
		})
	}
}

func TestOperatorTestdataNamesRegisteredTypes(t *testing.T) {
	entries, err := os.ReadDir(operatorTestdataDir)
	require.NoError(t, err)

	for _, entry := range entries {
		_, ok := lookupDefinition(OperatorType{valuer.NewString(entry.Name())})
		assert.True(t, ok, "%s/%s names no registered operator type", operatorTestdataDir, entry.Name())
	}
}

func TestOperatorTestCases(t *testing.T) {
	for _, definition := range Definitions() {
		for name, testCase := range readOperatorTestCases(t, definition.Type().StringValue()) {
			t.Run(definition.Type().StringValue()+"/"+name, func(t *testing.T) {
				spec, decodeErr := definition.decode(testCase.Spec)

				var got []FieldError
				if decodeErr != nil {
					got = []FieldError{*decodeErr}
				} else {
					got = spec.Validate()
				}

				require.Len(t, got, len(testCase.Errors), "got %v", got)
				for i, want := range testCase.Errors {
					assert.Equal(t, want.Path, got[i].Path)
					assert.Contains(t, got[i].Message, want.Message)
				}
			})
		}
	}
}

func TestOperatorSpecRoundTrip(t *testing.T) {
	for _, definition := range Definitions() {
		for name, testCase := range readOperatorTestCases(t, definition.Type().StringValue()) {
			if len(testCase.Errors) > 0 {
				continue
			}

			t.Run(definition.Type().StringValue()+"/"+name, func(t *testing.T) {
				spec, decodeErr := definition.decode(testCase.Spec)
				require.Nil(t, decodeErr)

				raw, err := json.Marshal(spec)
				require.NoError(t, err)

				again, decodeErr := definition.decode(raw)
				require.Nil(t, decodeErr)
				assert.Equal(t, spec, again)
			})
		}
	}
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
	assert.Len(t, mapping, len(Definitions()))
	assert.Len(t, operator.Schema.OneOf, len(Definitions()))

	for _, definition := range Definitions() {
		ref, ok := mapping[definition.Type().StringValue()]
		require.True(t, ok, definition.Type().StringValue())

		variant, ok := schemas[strings.TrimPrefix(ref, "#/components/schemas/")]
		require.True(t, ok, "%s maps to missing schema %s", definition.Type().StringValue(), ref)
		require.NotNil(t, variant.Schema)
		assert.Equal(t, []any{definition.Type().StringValue()}, variant.Schema.Properties["type"].Schema.Enum)
	}
}

func readOperatorTestCases(t *testing.T, operatorType string) map[string]operatorTestCase {
	t.Helper()

	paths, err := filepath.Glob(filepath.Join(operatorTestdataDir, operatorType, "*.json"))
	require.NoError(t, err)

	testCases := make(map[string]operatorTestCase, len(paths))
	for _, path := range paths {
		raw, err := os.ReadFile(path)
		require.NoError(t, err)

		var testCase operatorTestCase
		require.NoError(t, json.Unmarshal(raw, &testCase), path)
		testCases[strings.TrimSuffix(filepath.Base(path), ".json")] = testCase
	}

	return testCases
}
