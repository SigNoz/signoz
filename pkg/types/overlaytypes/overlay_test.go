package overlaytypes

import (
	"encoding/json"
	"testing"

	"github.com/SigNoz/signoz/pkg/types/changetypes"
	qbtypes "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestPostableOverlaysUnmarshalJSON(t *testing.T) {
	testCases := []struct {
		name    string
		body    string
		wantErr bool
	}{
		{name: "AllFields_Accepted", body: `{"kind":"deployment","start":1000,"end":2000,"filter":{"expression":"service.name = 'cart'"},"limit":200}`},
		{name: "MissingKind_Rejected", body: `{"start":1000,"end":2000,"limit":200}`, wantErr: true},
		{name: "StartAfterEnd_Rejected", body: `{"kind":"deployment","start":5000,"end":2000,"limit":200}`, wantErr: true},
		{name: "ZeroLimit_Rejected", body: `{"kind":"deployment","start":1000,"end":2000}`, wantErr: true},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			var postable PostableOverlays
			err := json.Unmarshal([]byte(testCase.body), &postable)

			if testCase.wantErr {
				require.Error(t, err)
				return
			}

			require.NoError(t, err)
		})
	}
}

func TestNewPostableChangesFromPostableOverlays(t *testing.T) {
	testCases := []struct {
		name           string
		postable       PostableOverlays
		wantExpression string
	}{
		{name: "NoFilter_NilFilter", postable: PostableOverlays{Kind: changetypes.KindDeployment, Start: 10, End: 20, Limit: 5}},
		{
			name:           "Filter_Copied",
			postable:       PostableOverlays{Kind: changetypes.KindDeployment, Start: 30, End: 40, Limit: 7, Filter: &qbtypes.Filter{Expression: "source = 'pushed'"}},
			wantExpression: "source = 'pushed'",
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			postableChanges := NewPostableChangesFromPostableOverlays(&testCase.postable)

			assert.Equal(t, testCase.postable.Kind, postableChanges.Kind)
			assert.Equal(t, testCase.postable.Start, postableChanges.Start)
			assert.Equal(t, testCase.postable.End, postableChanges.End)
			assert.Equal(t, testCase.postable.Limit, postableChanges.Limit)
			assert.Zero(t, postableChanges.Offset)
			assert.Nil(t, postableChanges.OrderBy)

			if testCase.wantExpression == "" {
				assert.Nil(t, postableChanges.Filter)
				return
			}

			require.NotNil(t, postableChanges.Filter)
			assert.Equal(t, testCase.wantExpression, postableChanges.Filter.Expression)
			assert.NotSame(t, testCase.postable.Filter, postableChanges.Filter)
		})
	}
}
