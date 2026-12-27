package changetypes

import (
	"encoding/json"

	"github.com/SigNoz/signoz/pkg/errors"
	qbtypes "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/SigNoz/signoz/pkg/valuer"
	"github.com/swaggest/jsonschema-go"
)

const (
	MaxLimit       = 5000
	OrderByKeyTime = "time"
)

var (
	KindDeployment = Kind{valuer.NewString("deployment")}

	SourceDetected = Source{valuer.NewString("detected")}
	SourcePushed   = Source{valuer.NewString("pushed")}
)

var (
	_ jsonschema.OneOfExposer = Change{}
	_ jsonschema.Preparer     = Change{}
)

type Kind struct {
	valuer.String
}

func (Kind) Enum() []any {
	return []any{KindDeployment}
}

type Source struct {
	valuer.String
}

func (Source) Enum() []any {
	return []any{SourceDetected, SourcePushed}
}

type PostableChanges struct {
	Kind    Kind             `json:"kind" required:"true" description:"The kind of change to list. One kind per call."`
	Start   int64            `json:"start" required:"true" description:"Start of the time range, in epoch milliseconds."`
	End     int64            `json:"end" required:"true" description:"End of the time range, in epoch milliseconds."`
	Filter  *qbtypes.Filter  `json:"filter" description:"Filter on any column, label or metadata key of a change."`
	OrderBy *qbtypes.OrderBy `json:"orderBy" description:"The only sort key is time."`
	Offset  int              `json:"offset"`
	Limit   int              `json:"limit" required:"true" description:"Maximum records to return. Values above 5000 are clamped."`
}

type Changes struct {
	Records              []Change               `json:"records" required:"true" nullable:"false"`
	Total                uint64                 `json:"total" required:"true" description:"All changes that matched, for paging."`
	HistoryAvailableFrom *int64                 `json:"historyAvailableFrom" required:"true" nullable:"true" description:"The earliest time a detected change is held for, in epoch milliseconds. Null when there is none."`
	Warning              *qbtypes.QueryWarnData `json:"warning" required:"true" nullable:"true"`
}

type Change struct {
	Kind Kind `json:"kind" required:"true"`
	Spec any  `json:"spec" required:"true"`
}

// Query is the validated list request handed to the store.
type Query struct {
	Kind             Kind
	Start            int64
	End              int64
	FilterExpression string
	OrderDirection   qbtypes.OrderDirection
	Offset           int
	Limit            int
}

type changeDeployment struct {
	Kind Kind           `json:"kind" required:"true"`
	Spec DeploymentSpec `json:"spec" required:"true"`
}

func NewQueryFromPostableChanges(postable *PostableChanges) *Query {
	query := &Query{
		Kind:           postable.Kind,
		Start:          postable.Start,
		End:            postable.End,
		OrderDirection: qbtypes.OrderDirectionDesc,
		Offset:         postable.Offset,
		Limit:          min(postable.Limit, MaxLimit),
	}

	if postable.Filter != nil {
		query.FilterExpression = postable.Filter.Expression
	}

	if postable.OrderBy != nil {
		query.OrderDirection = postable.OrderBy.Direction
	}

	return query
}

func NewChanges(records []Change, total uint64, historyAvailableFrom map[telemetrytypes.Signal]int64, warning *qbtypes.QueryWarnData) *Changes {
	if records == nil {
		records = make([]Change, 0)
	}

	return &Changes{
		Records:              records,
		Total:                total,
		HistoryAvailableFrom: NewHistoryAvailableFrom(historyAvailableFrom),
		Warning:              warning,
	}
}

// NewHistoryAvailableFrom returns the earliest of the per-signal values, nil when there are none.
func NewHistoryAvailableFrom(historyAvailableFrom map[telemetrytypes.Signal]int64) *int64 {
	var earliest *int64

	for _, unixMilli := range historyAvailableFrom {
		if earliest == nil || unixMilli < *earliest {
			earliest = &unixMilli
		}
	}

	return earliest
}

func ValidateKind(kind Kind) error {
	if kind.IsZero() {
		return errors.NewInvalidInputf(errors.CodeInvalidInput, "kind is required")
	}

	if kind != KindDeployment {
		return errors.NewInvalidInputf(errors.CodeInvalidInput, "unsupported kind: %s", kind.StringValue())
	}

	return nil
}

func ValidateTimeRange(start int64, end int64) error {
	if start <= 0 {
		return errors.NewInvalidInputf(errors.CodeInvalidInput, "invalid start time %d: start must be greater than 0", start)
	}

	if end <= 0 {
		return errors.NewInvalidInputf(errors.CodeInvalidInput, "invalid end time %d: end must be greater than 0", end)
	}

	if start >= end {
		return errors.NewInvalidInputf(errors.CodeInvalidInput, "invalid time range: start (%d) must be less than end (%d)", start, end)
	}

	return nil
}

func (postable *PostableChanges) Validate() error {
	if err := ValidateKind(postable.Kind); err != nil {
		return err
	}

	if err := ValidateTimeRange(postable.Start, postable.End); err != nil {
		return err
	}

	if postable.Limit < 1 {
		return errors.NewInvalidInputf(errors.CodeInvalidInput, "limit must be at least 1")
	}

	if postable.Offset < 0 {
		return errors.NewInvalidInputf(errors.CodeInvalidInput, "offset cannot be negative")
	}

	if postable.OrderBy != nil {
		if postable.OrderBy.Key.Name != OrderByKeyTime {
			return errors.NewInvalidInputf(errors.CodeInvalidInput, "invalid order by key: %s", postable.OrderBy.Key.Name)
		}

		if postable.OrderBy.Direction != qbtypes.OrderDirectionAsc && postable.OrderBy.Direction != qbtypes.OrderDirectionDesc {
			return errors.NewInvalidInputf(errors.CodeInvalidInput, "invalid order by direction: %s", postable.OrderBy.Direction.StringValue())
		}
	}

	return nil
}

func (postable *PostableChanges) UnmarshalJSON(data []byte) error {
	type raw PostableChanges

	var decoded raw
	if err := json.Unmarshal(data, &decoded); err != nil {
		return errors.NewInvalidInputf(errors.CodeInvalidInput, "failed to unmarshal changes request: %v", err)
	}

	*postable = PostableChanges(decoded)

	return postable.Validate()
}

func (Change) JSONSchemaOneOf() []any {
	return []any{changeDeployment{}}
}

func (Change) PrepareJSONSchema(schema *jsonschema.Schema) error {
	if schema.ExtraProperties == nil {
		schema.ExtraProperties = map[string]any{}
	}

	schema.ExtraProperties["x-signoz-discriminator"] = map[string]any{
		"propertyName": "kind",
		"mapping": map[string]string{
			KindDeployment.StringValue(): "#/components/schemas/ChangetypesChangeDeployment",
		},
	}

	return nil
}

func (change *Change) UnmarshalJSON(data []byte) error {
	var raw map[string]json.RawMessage
	if err := json.Unmarshal(data, &raw); err != nil {
		return errors.NewInvalidInputf(errors.CodeInvalidInput, "failed to unmarshal change: %v", err)
	}

	if err := json.Unmarshal(raw["kind"], &change.Kind); err != nil {
		return errors.NewInvalidInputf(errors.CodeInvalidInput, "failed to unmarshal change kind: %v", err)
	}

	switch change.Kind {
	case KindDeployment:
		var spec DeploymentSpec
		if err := json.Unmarshal(raw["spec"], &spec); err != nil {
			return errors.NewInvalidInputf(errors.CodeInvalidInput, "failed to unmarshal deployment spec: %v", err)
		}

		change.Spec = spec
	default:
		return errors.NewInvalidInputf(errors.CodeUnsupported, "unknown change kind")
	}

	return nil
}
