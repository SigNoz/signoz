package authtypes

import (
	"strings"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/valuer"
)

func TestListAuthClientsParamsValidate(t *testing.T) {
	testCases := []struct {
		name            string
		params          ListAuthClientsParams
		expectedParams  ListAuthClientsParams
		expectedMessage string
	}{
		{
			name:           "Empty_Defaults",
			params:         ListAuthClientsParams{},
			expectedParams: ListAuthClientsParams{Sort: AuthClientListSortCreatedAt, Order: AuthClientListOrderDesc, Limit: DefaultAuthClientListLimit},
		},
		{
			name:           "LimitAboveMax_Capped",
			params:         ListAuthClientsParams{Sort: AuthClientListSortName, Order: AuthClientListOrderAsc, Limit: 500, Offset: 40},
			expectedParams: ListAuthClientsParams{Sort: AuthClientListSortName, Order: AuthClientListOrderAsc, Limit: MaxAuthClientListLimit, Offset: 40},
		},
		{
			name:            "UnknownSort_Error",
			params:          ListAuthClientsParams{Sort: AuthClientListSort{valuer.NewString("client_id")}},
			expectedMessage: "invalid sort",
		},
		{
			name:            "UnknownOrder_Error",
			params:          ListAuthClientsParams{Order: AuthClientListOrder{valuer.NewString("up")}},
			expectedMessage: "invalid order",
		},
		{
			name:            "NegativeLimit_Error",
			params:          ListAuthClientsParams{Limit: -1},
			expectedMessage: "invalid limit",
		},
		{
			name:            "NegativeOffset_Error",
			params:          ListAuthClientsParams{Offset: -1},
			expectedMessage: "invalid offset",
		},
		{
			name:            "QueryTooLong_Error",
			params:          ListAuthClientsParams{Query: strings.Repeat("a", MaxAuthClientListQueryLen+1)},
			expectedMessage: "query cannot be longer",
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			err := testCase.params.Validate()

			if testCase.expectedMessage != "" {
				require.Error(t, err)
				assert.True(t, errors.Ast(err, errors.TypeInvalidInput))
				assert.Contains(t, err.Error(), testCase.expectedMessage)
				return
			}

			require.NoError(t, err)
			assert.Equal(t, testCase.expectedParams, testCase.params)
		})
	}
}
