package overlaytypes

import (
	"encoding/json"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/types/changetypes"
	qbtypes "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
)

type PostableOverlays struct {
	Kind   changetypes.Kind `json:"kind" required:"true" description:"The kind of change to overlay. One kind per call."`
	Start  int64            `json:"start" required:"true" description:"Start of the time range, in epoch milliseconds."`
	End    int64            `json:"end" required:"true" description:"End of the time range, in epoch milliseconds."`
	Filter *qbtypes.Filter  `json:"filter" description:"Filter on any column, label or metadata key of a change."`
	Limit  int              `json:"limit" required:"true" description:"Maximum records to return. Values above 5000 are clamped."`
}

type Overlays struct {
	Records              []changetypes.Change   `json:"records" required:"true" nullable:"false"`
	HistoryAvailableFrom *int64                 `json:"historyAvailableFrom" required:"true" nullable:"true" description:"The earliest time a detected change is held for, in epoch milliseconds. Null when there is none."`
	Warning              *qbtypes.QueryWarnData `json:"warning" required:"true" nullable:"true"`
}

func NewPostableChangesFromPostableOverlays(postable *PostableOverlays) *changetypes.PostableChanges {
	postableChanges := &changetypes.PostableChanges{
		Kind:  postable.Kind,
		Start: postable.Start,
		End:   postable.End,
		Limit: postable.Limit,
	}

	if postable.Filter != nil {
		postableChanges.Filter = postable.Filter.Copy()
	}

	return postableChanges
}

func NewOverlaysFromChanges(changes *changetypes.Changes) *Overlays {
	return &Overlays{
		Records:              changes.Records,
		HistoryAvailableFrom: changes.HistoryAvailableFrom,
		Warning:              changes.Warning,
	}
}

func (postable *PostableOverlays) Validate() error {
	if err := changetypes.ValidateKind(postable.Kind); err != nil {
		return err
	}

	if err := changetypes.ValidateTimeRange(postable.Start, postable.End); err != nil {
		return err
	}

	if postable.Limit < 1 {
		return errors.NewInvalidInputf(errors.CodeInvalidInput, "limit must be at least 1")
	}

	return nil
}

func (postable *PostableOverlays) UnmarshalJSON(data []byte) error {
	type raw PostableOverlays

	var decoded raw
	if err := json.Unmarshal(data, &decoded); err != nil {
		return errors.NewInvalidInputf(errors.CodeInvalidInput, "failed to unmarshal overlays request: %v", err)
	}

	*postable = PostableOverlays(decoded)

	return postable.Validate()
}
