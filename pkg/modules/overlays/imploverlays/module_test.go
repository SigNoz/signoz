package imploverlays

import (
	"context"
	"testing"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/modules/changes/changestest"
	"github.com/SigNoz/signoz/pkg/types/changetypes"
	"github.com/SigNoz/signoz/pkg/types/overlaytypes"
	"github.com/SigNoz/signoz/pkg/valuer"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
	"github.com/stretchr/testify/require"
)

func TestModuleListOverlays(t *testing.T) {
	historyAvailableFrom := int64(1200)

	testCases := []struct {
		name       string
		changes    *changetypes.Changes
		changesErr error
		wantErr    bool
	}{
		{
			name: "Changes_RecordsAndHistoryCarried",
			changes: &changetypes.Changes{
				Records:              []changetypes.Change{{Kind: changetypes.KindDeployment}, {Kind: changetypes.KindDeployment}},
				Total:                2,
				HistoryAvailableFrom: &historyAvailableFrom,
			},
		},
		{name: "NoChanges_EmptyRecords", changes: &changetypes.Changes{Records: []changetypes.Change{}}},
		{name: "ChangesFails_ErrorPassedUp", changesErr: errors.NewInternalf(errors.CodeInternal, "changes failed"), wantErr: true},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			changesModule := changestest.NewMockModule(t)
			orgID := valuer.GenerateUUID()

			changesModule.EXPECT().ListChanges(mock.Anything, orgID, mock.MatchedBy(func(postable *changetypes.PostableChanges) bool {
				return postable.Kind == changetypes.KindDeployment && postable.Offset == 0 && postable.OrderBy == nil && postable.Limit == 25
			})).Return(testCase.changes, testCase.changesErr)

			overlays, err := NewModule(changesModule).ListOverlays(context.Background(), orgID, &overlaytypes.PostableOverlays{Kind: changetypes.KindDeployment, Start: 100, End: 200, Limit: 25})

			if testCase.wantErr {
				require.Error(t, err)
				return
			}

			require.NoError(t, err)
			require.NotNil(t, overlays)
			assert.Equal(t, testCase.changes.Records, overlays.Records)
			assert.Equal(t, testCase.changes.HistoryAvailableFrom, overlays.HistoryAvailableFrom)
		})
	}
}
