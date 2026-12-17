package querybuildertypesv5

import (
	"testing"

	"github.com/stretchr/testify/assert"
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
		{
			name:          "AlterTable",
			query:         "ALTER TABLE signoz_table DELETE where true",
			expectedError: "operation alter table is not allowed",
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
		})
	}
}
