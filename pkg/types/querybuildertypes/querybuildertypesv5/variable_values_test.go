package querybuildertypesv5

import (
	"testing"

	"github.com/stretchr/testify/assert"

	"github.com/SigNoz/signoz/pkg/errors"
)

func TestVariableValuesRequest_Validate(t *testing.T) {
	testCases := []struct {
		name          string
		query         string
		expectedError string
	}{
		{
			name:  "Select",
			query: "SELECT DISTINCT name FROM table",
		},
		{
			name:          "Blank",
			query:         "  ",
			expectedError: "query is required",
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			err := (&VariableValuesRequest{Query: testCase.query}).Validate()
			if testCase.expectedError == "" {
				assert.NoError(t, err)
				return
			}
			assert.ErrorContains(t, err, testCase.expectedError)
			assert.True(t, errors.Asc(err, ErrCodeVariableQueryEmpty))
		})
	}
}
