package changestypes

import (
	"encoding/json"
	"slices"

	"github.com/SigNoz/signoz/pkg/errors"
	qbtypes "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/SigNoz/signoz/pkg/valuer"
	"github.com/swaggest/jsonschema-go"
)

const (
	// MaxLimit is the largest page a changes request can ask for.
	MaxLimit = 5000
	// TimeOrderByKey is the only key a changes request can order by.
	TimeOrderByKey = "time"
)

var ValidSignals = []telemetrytypes.Signal{telemetrytypes.SignalTraces, telemetrytypes.SignalLogs}

type Kind struct {
	valuer.String
}

var (
	KindDeployment = Kind{valuer.NewString("deployment")}
)

func (Kind) Enum() []any {
	return []any{
		KindDeployment,
	}
}

type Changes struct {
	Records              []Change               `json:"records" required:"true"`
	Total                int                    `json:"total" required:"true"`
	HistoryAvailableFrom int64                  `json:"historyAvailableFrom" required:"true"`
	Warning              *qbtypes.QueryWarnData `json:"warning,omitempty"`
}

type Change struct {
	Kind Kind `json:"kind" required:"true"`
	Spec any  `json:"spec" required:"true"`
}

// PostableChanges is the request body for the full, paginated changes API.
type PostableChanges struct {
	Kind    Kind                    `json:"kind" required:"true"`
	Start   int64                   `json:"start" required:"true"`
	End     int64                   `json:"end" required:"true"`
	Signals []telemetrytypes.Signal `json:"signals"`
	Filter  *qbtypes.Filter         `json:"filter"`
	OrderBy *qbtypes.OrderBy        `json:"orderBy"`
	Offset  int                     `json:"offset"`
	Limit   int                     `json:"limit" required:"true"`
}

// PostableOverlays is the request body for the chart-overlay changes API. It
// differs from PostableChanges only in rejecting offset and orderBy; the limit
// still bounds the returned records.
type PostableOverlays struct {
	Kind    Kind                    `json:"kind" required:"true"`
	Start   int64                   `json:"start" required:"true"`
	End     int64                   `json:"end" required:"true"`
	Signals []telemetrytypes.Signal `json:"signals"`
	Filter  *qbtypes.Filter         `json:"filter"`
	OrderBy *qbtypes.OrderBy        `json:"orderBy"`
	Offset  *int                    `json:"offset"`
	Limit   int                     `json:"limit" required:"true"`
}

var (
	_ jsonschema.OneOfExposer = Change{}
	_ jsonschema.Preparer     = Change{}
)

// changeDeployment is the OpenAPI schema for a Change with kind=deployment.
type changeDeployment struct {
	Kind Kind           `json:"kind" required:"true"`
	Spec DeploymentSpec `json:"spec" required:"true"`
}

func (Change) JSONSchemaOneOf() []any {
	return []any{
		changeDeployment{},
	}
}

func (Change) PrepareJSONSchema(schema *jsonschema.Schema) error {
	if schema.ExtraProperties == nil {
		schema.ExtraProperties = map[string]any{}
	}

	schema.ExtraProperties["x-signoz-discriminator"] = map[string]any{
		"propertyName": "kind",
		"mapping": map[string]string{
			KindDeployment.StringValue(): "#/components/schemas/ChangestypesChangeDeployment",
		},
	}

	return nil
}

func (req *PostableChanges) Validate() error {
	if req == nil {
		return errors.NewInvalidInputf(errors.CodeInvalidInput, "request is nil")
	}

	limit, err := validateCommonFields(req.Kind, req.Start, req.End, req.Signals, req.Limit)
	if err != nil {
		return err
	}
	req.Limit = limit

	if req.Offset < 0 {
		return errors.NewInvalidInputf(errors.CodeInvalidInput, "offset cannot be negative")
	}

	if err := validateOrderBy(req.OrderBy); err != nil {
		return err
	}

	return nil
}

func (req *PostableOverlays) Validate() error {
	if req == nil {
		return errors.NewInvalidInputf(errors.CodeInvalidInput, "request is nil")
	}

	limit, err := validateCommonFields(req.Kind, req.Start, req.End, req.Signals, req.Limit)
	if err != nil {
		return err
	}
	req.Limit = limit

	if req.Offset != nil {
		return errors.NewInvalidInputf(errors.CodeInvalidInput, "offset is not supported for overlays")
	}

	if req.OrderBy != nil {
		return errors.NewInvalidInputf(errors.CodeInvalidInput, "orderBy is not supported for overlays")
	}

	return nil
}

// ToChanges converts an already validated overlay request into the shared
// changes request. Overlays never page or order, so offset and orderBy are
// left zero.
func (req *PostableOverlays) ToChanges() *PostableChanges {
	return &PostableChanges{
		Kind:    req.Kind,
		Start:   req.Start,
		End:     req.End,
		Signals: req.Signals,
		Filter:  req.Filter,
		Limit:   req.Limit,
	}
}

func (req *PostableChanges) ResolvedSignals() []telemetrytypes.Signal {
	return resolveSignals(req.Signals)
}

func (req *PostableChanges) OrderDirection() qbtypes.OrderDirection {
	if req.OrderBy != nil && req.OrderBy.Direction == qbtypes.OrderDirectionDesc {
		return qbtypes.OrderDirectionDesc
	}
	return qbtypes.OrderDirectionAsc
}

func validateCommonFields(kind Kind, start, end int64, signals []telemetrytypes.Signal, limit int) (int, error) {
	if kind != KindDeployment {
		return 0, errors.NewInvalidInputf(errors.CodeInvalidInput, "invalid kind %q: only %q is supported", kind.StringValue(), KindDeployment.StringValue())
	}

	if start <= 0 {
		return 0, errors.NewInvalidInputf(errors.CodeInvalidInput, "invalid start time %d: start must be greater than 0", start)
	}

	if end <= 0 {
		return 0, errors.NewInvalidInputf(errors.CodeInvalidInput, "invalid end time %d: end must be greater than 0", end)
	}

	if start >= end {
		return 0, errors.NewInvalidInputf(errors.CodeInvalidInput, "invalid time range: start (%d) must be less than end (%d)", start, end)
	}

	for _, signal := range signals {
		if !slices.Contains(ValidSignals, signal) {
			return 0, errors.NewInvalidInputf(errors.CodeInvalidInput, "invalid signal %q: must be one of %q, %q", signal.StringValue(), telemetrytypes.SignalTraces.StringValue(), telemetrytypes.SignalLogs.StringValue())
		}
	}

	if limit < 1 {
		return 0, errors.NewInvalidInputf(errors.CodeInvalidInput, "limit must be greater than 0")
	}
	if limit > MaxLimit {
		limit = MaxLimit
	}

	return limit, nil
}

func validateOrderBy(orderBy *qbtypes.OrderBy) error {
	if orderBy == nil {
		return nil
	}
	if orderBy.Key.Name != TimeOrderByKey {
		return errors.NewInvalidInputf(errors.CodeInvalidInput, "invalid order by key %q: only %q is supported", orderBy.Key.Name, TimeOrderByKey)
	}
	if direction := orderBy.Direction.StringValue(); direction != "" && direction != qbtypes.OrderDirectionAsc.StringValue() && direction != qbtypes.OrderDirectionDesc.StringValue() {
		return errors.NewInvalidInputf(errors.CodeInvalidInput, "invalid order by direction %q: must be %q or %q", direction, qbtypes.OrderDirectionAsc.StringValue(), qbtypes.OrderDirectionDesc.StringValue())
	}
	return nil
}

// UnmarshalJSON validates input immediately after decoding.
func (req *PostableChanges) UnmarshalJSON(data []byte) error {
	type raw PostableChanges
	var decoded raw
	if err := json.Unmarshal(data, &decoded); err != nil {
		return err
	}
	*req = PostableChanges(decoded)
	return req.Validate()
}

// UnmarshalJSON validates input immediately after decoding.
func (req *PostableOverlays) UnmarshalJSON(data []byte) error {
	type raw PostableOverlays
	var decoded raw
	if err := json.Unmarshal(data, &decoded); err != nil {
		return err
	}
	*req = PostableOverlays(decoded)
	return req.Validate()
}

func resolveSignals(signals []telemetrytypes.Signal) []telemetrytypes.Signal {
	if len(signals) == 0 {
		return []telemetrytypes.Signal{telemetrytypes.SignalTraces, telemetrytypes.SignalLogs}
	}

	resolved := make([]telemetrytypes.Signal, 0, len(signals))
	for _, signal := range signals {
		if !slices.Contains(resolved, signal) {
			resolved = append(resolved, signal)
		}
	}
	return resolved
}
