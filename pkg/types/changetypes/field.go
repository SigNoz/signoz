package changetypes

import (
	"slices"
	"strings"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
)

const (
	DefaultFieldsLimit = 50
	MaxFieldsLimit     = 1000

	FieldKeySignal    = "signal"
	FieldKeySource    = "source"
	FieldKeyEventName = "event_name"
)

type PostableFieldKeysParams struct {
	Kind           Kind   `query:"kind" required:"true" description:"The kind of change to look up keys for."`
	SearchText     string `query:"searchText" description:"Text the key name must contain."`
	StartUnixMilli int64  `query:"startUnixMilli" description:"Start of the time range, in epoch milliseconds."`
	EndUnixMilli   int64  `query:"endUnixMilli" description:"End of the time range, in epoch milliseconds."`
	Limit          int    `query:"limit" description:"Maximum keys to return. Defaults to 50."`
}

type PostableFieldValuesParams struct {
	PostableFieldKeysParams
	Name string `query:"name" required:"true" description:"The key to return values of."`
}

// FieldsQuery is the validated fields request handed to the store.
type FieldsQuery struct {
	Kind       Kind
	Name       string
	SearchText string
	Start      int64
	End        int64
	Limit      int
}

func ColumnFieldKeys() []string {
	return []string{FieldKeySignal, FieldKeySource, FieldKeyEventName}
}

// NewFieldsQueryFromPostableFieldKeysParams asks for one key more than the limit, so a cut list can be told from a complete one.
func NewFieldsQueryFromPostableFieldKeysParams(params *PostableFieldKeysParams) *FieldsQuery {
	return &FieldsQuery{
		Kind:       params.Kind,
		SearchText: params.SearchText,
		Start:      params.StartUnixMilli,
		End:        params.EndUnixMilli,
		Limit:      params.limitOrDefault() + 1,
	}
}

func NewFieldsQueryFromPostableFieldValuesParams(params *PostableFieldValuesParams) *FieldsQuery {
	query := NewFieldsQueryFromPostableFieldKeysParams(&params.PostableFieldKeysParams)
	query.Name = params.Name

	return query
}

func NewGettableFieldKeys(storedKeys []string, params *PostableFieldKeysParams) *telemetrytypes.GettableFieldKeys {
	names := make([]string, 0, len(storedKeys)+len(ColumnFieldKeys()))

	for _, columnKey := range ColumnFieldKeys() {
		if strings.Contains(columnKey, strings.ToLower(params.SearchText)) {
			names = append(names, columnKey)
		}
	}

	names = append(names, storedKeys...)
	slices.Sort(names)
	names = slices.Compact(names)

	limit := params.limitOrDefault()
	complete := len(names) <= limit
	if !complete {
		names = names[:limit]
	}

	keys := make(map[string][]*telemetrytypes.TelemetryFieldKey, len(names))
	for _, name := range names {
		keys[name] = []*telemetrytypes.TelemetryFieldKey{{Name: name, FieldDataType: telemetrytypes.FieldDataTypeString}}
	}

	return &telemetrytypes.GettableFieldKeys{Keys: keys, Complete: complete}
}

func NewGettableFieldValues(storedValues []string, params *PostableFieldValuesParams) *telemetrytypes.GettableFieldValues {
	values := slices.Clone(storedValues)
	if values == nil {
		values = make([]string, 0)
	}

	limit := params.limitOrDefault()
	complete := len(values) <= limit
	if !complete {
		values = values[:limit]
	}

	return &telemetrytypes.GettableFieldValues{
		Values:   &telemetrytypes.TelemetryFieldValues{StringValues: values},
		Complete: complete,
	}
}

func (params *PostableFieldKeysParams) Validate() error {
	if err := ValidateKind(params.Kind); err != nil {
		return err
	}

	if params.StartUnixMilli < 0 || params.EndUnixMilli < 0 {
		return errors.NewInvalidInputf(errors.CodeInvalidInput, "startUnixMilli and endUnixMilli cannot be negative")
	}

	if params.StartUnixMilli > 0 && params.EndUnixMilli > 0 && params.StartUnixMilli >= params.EndUnixMilli {
		return errors.NewInvalidInputf(errors.CodeInvalidInput, "invalid time range: startUnixMilli (%d) must be less than endUnixMilli (%d)", params.StartUnixMilli, params.EndUnixMilli)
	}

	if params.Limit < 0 || params.Limit > MaxFieldsLimit {
		return errors.NewInvalidInputf(errors.CodeInvalidInput, "limit must be between 0 and %d", MaxFieldsLimit)
	}

	return nil
}

func (params *PostableFieldValuesParams) Validate() error {
	if err := params.PostableFieldKeysParams.Validate(); err != nil {
		return err
	}

	if params.Name == "" {
		return errors.NewInvalidInputf(errors.CodeInvalidInput, "name is required")
	}

	return nil
}

func (params *PostableFieldKeysParams) limitOrDefault() int {
	if params.Limit == 0 {
		return DefaultFieldsLimit
	}

	return params.Limit
}
