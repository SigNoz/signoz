package logpipelinetypes

import (
	"strings"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestListLogPipelinesParamsValidate(t *testing.T) {
	testCases := []struct {
		name           string
		params         ListLogPipelinesParams
		expectedLimit  int
		expectedOffset int
		errMsg         string
	}{
		{name: "Empty_Defaults", params: ListLogPipelinesParams{}, expectedLimit: DefaultLogPipelineListLimit},
		{name: "Page", params: ListLogPipelinesParams{Query: "state = 'enabled'", Limit: 50, Offset: 10}, expectedLimit: 50, expectedOffset: 10},
		{name: "LimitAboveMax_Capped", params: ListLogPipelinesParams{Limit: 500}, expectedLimit: MaxLogPipelineListLimit},
		{name: "NegativeLimit", params: ListLogPipelinesParams{Limit: -1}, errMsg: "limit: must be a positive integer"},
		{name: "NegativeOffset", params: ListLogPipelinesParams{Offset: -1}, errMsg: "offset: must be a non-negative integer"},
		{name: "QueryTooLong", params: ListLogPipelinesParams{Query: strings.Repeat("a", MaxLogPipelineListQueryLen+1)}, errMsg: "query: cannot be longer"},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			err := testCase.params.Validate()
			if testCase.errMsg != "" {
				require.Error(t, err)
				assert.Contains(t, err.Error(), testCase.errMsg)
				return
			}

			require.NoError(t, err)
			assert.Equal(t, testCase.expectedLimit, testCase.params.Limit)
			assert.Equal(t, testCase.expectedOffset, testCase.params.Offset)
		})
	}
}
