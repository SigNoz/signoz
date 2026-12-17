package middleware

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/SigNoz/signoz/pkg/flagger"
	"github.com/SigNoz/signoz/pkg/flagger/flaggertest"
	"github.com/SigNoz/signoz/pkg/types/authtypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

func TestGateOn(t *testing.T) {
	testCases := []struct {
		name                string
		flags               map[string]bool
		claims              *authtypes.Claims
		suggestions         []string
		expectedStatus      int
		expectedCalled      bool
		expectedCode        string
		expectedSuggestions []string
	}{
		{
			name:           "FlagEnabled_Served",
			flags:          map[string]bool{flagger.FeatureEnableLegacyQueryEndpoints.String(): true},
			claims:         &authtypes.Claims{OrgID: valuer.GenerateUUID().StringValue()},
			suggestions:    []string{"use /api/v5/query_range"},
			expectedStatus: http.StatusOK,
			expectedCalled: true,
		},
		{
			name:                "FlagDefault_WithSuggestion_NotFound",
			claims:              &authtypes.Claims{OrgID: valuer.GenerateUUID().StringValue()},
			suggestions:         []string{"use /api/v1/fields/keys"},
			expectedStatus:      http.StatusNotFound,
			expectedCode:        "endpoint_disabled",
			expectedSuggestions: []string{"use /api/v1/fields/keys"},
		},
		{
			name:                "FlagDefault_WithoutSuggestion_NotFound",
			claims:              &authtypes.Claims{OrgID: valuer.GenerateUUID().StringValue()},
			expectedStatus:      http.StatusNotFound,
			expectedCode:        "endpoint_disabled",
			expectedSuggestions: []string{},
		},
		{
			name:                "NoClaims_Unauthenticated",
			expectedStatus:      http.StatusUnauthorized,
			expectedCode:        "unauthenticated",
			expectedSuggestions: []string{},
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			called := false
			next := func(rw http.ResponseWriter, _ *http.Request) {
				called = true
				rw.WriteHeader(http.StatusOK)
			}

			req := httptest.NewRequest(http.MethodPost, "/", nil)
			if testCase.claims != nil {
				req = req.WithContext(authtypes.NewContextWithClaims(req.Context(), *testCase.claims))
			}

			rw := httptest.NewRecorder()
			gate := NewGate(flaggertest.WithBooleanFlags(t, testCase.flags))
			gate.On(flagger.FeatureEnableLegacyQueryEndpoints, next, testCase.suggestions...)(rw, req)

			assert.Equal(t, testCase.expectedStatus, rw.Code)
			assert.Equal(t, testCase.expectedCalled, called)

			if testCase.expectedCalled {
				return
			}

			var body struct {
				Error struct {
					Code        string   `json:"code"`
					Suggestions []string `json:"suggestions"`
				} `json:"error"`
			}
			require.NoError(t, json.Unmarshal(rw.Body.Bytes(), &body))
			assert.Equal(t, testCase.expectedCode, body.Error.Code)
			assert.Equal(t, testCase.expectedSuggestions, body.Error.Suggestions)
		})
	}
}
