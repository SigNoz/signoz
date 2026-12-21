package derivedmetrictypes

import (
	"database/sql/driver"
	"encoding/json"
	"regexp"
	"strings"
	"time"

	"github.com/uptrace/bun"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/types"
	qbtypes "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

// NamePrefix marks a metric as derived wherever its name is shown and keeps
// user names out of SigNoz's own and OpenTelemetry's namespaces.
const NamePrefix = "signoz.derived."

// MaxLabels is the most arguments the query builder's count_distinct takes,
// which counts a definition's label combinations.
const MaxLabels = 10

var (
	ErrCodeDerivedMetricUnsupported         = errors.MustNewCode("derived_metric_unsupported")
	ErrCodeDerivedMetricInvalidInput        = errors.MustNewCode("derived_metric_invalid_input")
	ErrCodeDerivedMetricNotFound            = errors.MustNewCode("derived_metric_not_found")
	ErrCodeDerivedMetricAlreadyExists       = errors.MustNewCode("derived_metric_already_exists")
	ErrCodeDerivedMetricTooManyCombinations = errors.MustNewCode("derived_metric_too_many_combinations")
)

// nameRegex is the name rule of the SigNoz semantic conventions,
// policies/after_resolution/names.rego, applied to the part after NamePrefix.
var nameRegex = regexp.MustCompile(`^[a-z][a-z0-9]*([._][a-z0-9]+)*$`)

// Definition is the record that makes a metric derived and says how
// collectors measure it. It is immutable but for deletion.
type Definition struct {
	bun.BaseModel `bun:"table:derived_metric_definition" json:"-"`

	types.Identifiable
	types.TimeAuditable
	types.UserAuditable

	OrgID       valuer.UUID           `bun:"org_id,type:text,notnull" json:"-"`
	Name        string                `bun:"name,type:text,notnull" json:"name" required:"true" description:"The metric name, starting with signoz.derived.; fixed for the metric's life."`
	Description string                `bun:"description,type:text,notnull,default:''" json:"description" required:"true" description:"The metric's description."`
	Unit        string                `bun:"unit,type:text,notnull,default:''" json:"unit" required:"true" description:"The metric's unit. With ns, us, ms or s, a histogram that omits its buckets gets the default set in that unit."`
	Signal      telemetrytypes.Signal `bun:"signal,type:text,notnull" json:"signal" required:"true" description:"The signal measured: traces or logs."`
	Filter      qbtypes.Filter        `bun:"filter,type:text,notnull" json:"filter" required:"true" description:"The spans or log records measured, in the query builder filter grammar the explorer uses."`
	Aggregation Aggregation           `bun:"aggregation,type:text,notnull" json:"aggregation" required:"true" description:"What each matching span or log record adds: count, or an attribute's value as a sum or a histogram."`
	Labels      LabelList             `bun:"labels,type:text,notnull,default:'[]'" json:"labels" required:"true" nullable:"false" description:"The span, log or resource attributes that are the metric's labels, as sent at creation."`
	// ResolvedLabels are Labels as the keys they resolved to at creation,
	// resource.k or attribute.k: where the collector reads each label.
	ResolvedLabels LabelList `bun:"resolved_labels,type:text,notnull,default:'[]'" json:"-"`
	// FilterProgram and ValueProgram are the expr programs the collector runs,
	// compiled from Filter and Aggregation once at creation so a definition keeps
	// them when the translator changes.
	FilterProgram string     `bun:"filter_program,type:text,notnull,default:''" json:"-"`
	ValueProgram  string     `bun:"value_program,type:text,notnull,default:''" json:"-"`
	DeletedAt     *time.Time `bun:"deleted_at" json:"deletedAt" nullable:"true" description:"When the metric was stopped; null while it is active."`
}

type PostableDefinition struct {
	Name        string                `json:"name" required:"true" description:"The metric name, starting with signoz.derived.; fixed for the metric's life."`
	Description string                `json:"description" description:"The metric's description. Empty for none."`
	Unit        string                `json:"unit" description:"The metric's unit. With ns, us, ms or s, a histogram that omits its buckets gets the default set in that unit. Empty for none."`
	Signal      telemetrytypes.Signal `json:"signal" required:"true" description:"The signal measured: traces or logs."`
	Filter      *qbtypes.Filter       `json:"filter" required:"true" nullable:"false" description:"The spans or log records measured, in the query builder filter grammar the explorer uses. An empty expression measures every span or log record."`
	Aggregation Aggregation           `json:"aggregation" required:"true" description:"What each matching span or log record adds: count, or an attribute's value as a sum or a histogram."`
	Labels      []string              `json:"labels" required:"true" nullable:"false" description:"The span, log or resource attributes that become the metric's labels, at most 10; [] for none. Every other attribute is summed away."`
}

// MarkDeleted stops the metric but keeps the row, because the metric's points
// stay in ClickHouse until retention drops them. Keeping the row keeps the
// name taken, so a new definition cannot write another meaning into the same
// series, and keeps those points linked to what they measured.
func (definition *Definition) MarkDeleted(deletedBy string) error {
	if definition.DeletedAt != nil {
		return errors.Newf(errors.TypeNotFound, ErrCodeDerivedMetricNotFound, "no active derived metric %q", definition.Name)
	}

	now := time.Now()
	definition.DeletedAt = &now
	definition.UpdatedAt = now
	definition.UpdatedBy = deletedBy
	return nil
}

// ToStats is what the "Derived Metric Created" event reports.
func (definition *Definition) ToStats() map[string]any {
	return map[string]any{
		"signal":      definition.Signal.StringValue(),
		"aggregation": definition.Aggregation.Kind.StringValue(),
		"labels":      int64(len(definition.Labels)),
	}
}

func (postable *PostableDefinition) UnmarshalJSON(data []byte) error {
	type alias PostableDefinition
	var decoded alias
	if err := decodeStrict(data, &decoded); err != nil {
		return err
	}
	*postable = PostableDefinition(decoded)
	postable.Aggregation.fillDefaultBuckets(postable.Unit)
	return postable.Validate()
}

func (postable *PostableDefinition) Validate() error {
	if err := validateName(postable.Name); err != nil {
		return err
	}
	if err := validateSignal(postable.Signal); err != nil {
		return err
	}
	if postable.Filter == nil {
		return errors.NewInvalidInputf(ErrCodeDerivedMetricInvalidInput, "filter is required")
	}
	if postable.Aggregation.Spec == nil {
		return errors.NewInvalidInputf(ErrCodeDerivedMetricInvalidInput, "aggregation is required")
	}
	if spec, ok := postable.Aggregation.Spec.(HistogramSpec); ok && len(spec.Buckets) == 0 {
		return errors.NewInvalidInputf(ErrCodeDerivedMetricInvalidInput, "aggregation.spec.buckets is required for a histogram; it may be omitted only when unit is ns, us, ms or s")
	}
	if postable.Labels == nil {
		return errors.NewInvalidInputf(ErrCodeDerivedMetricInvalidInput, "labels is required; send [] for none")
	}
	return validateLabels(postable.Labels)
}

// ToDefinition builds the definition with the programs and resolved labels the
// collector runs. Two labels that resolved to the same key are refused.
func (postable *PostableDefinition) ToDefinition(orgID valuer.UUID, createdBy string, filterProgram, valueProgram string, resolvedLabels []string) (*Definition, error) {
	if err := validateLabels(resolvedLabels); err != nil {
		return nil, err
	}

	now := time.Now()

	return &Definition{
		Identifiable:   types.Identifiable{ID: valuer.GenerateUUID()},
		TimeAuditable:  types.TimeAuditable{CreatedAt: now, UpdatedAt: now},
		UserAuditable:  types.UserAuditable{CreatedBy: createdBy, UpdatedBy: createdBy},
		OrgID:          orgID,
		Name:           postable.Name,
		Description:    postable.Description,
		Unit:           postable.Unit,
		Signal:         postable.Signal,
		Filter:         *postable.Filter,
		Aggregation:    postable.Aggregation,
		Labels:         LabelList(postable.Labels),
		ResolvedLabels: LabelList(resolvedLabels),
		FilterProgram:  filterProgram,
		ValueProgram:   valueProgram,
	}, nil
}

// LabelList is a []string persisted as a single JSON text column.
type LabelList []string

func (labels LabelList) Value() (driver.Value, error) {
	if labels == nil {
		return "[]", nil
	}
	b, err := json.Marshal(labels)
	if err != nil {
		return nil, err
	}
	return string(b), nil
}

func (labels *LabelList) Scan(src any) error {
	var raw []byte
	switch v := src.(type) {
	case string:
		raw = []byte(v)
	case []byte:
		raw = v
	case nil:
		*labels = nil
		return nil
	default:
		return errors.NewInternalf(errors.CodeInternal, "derivedmetrictypes: cannot scan %T into LabelList", src)
	}
	return json.Unmarshal(raw, labels)
}

func validateName(name string) error {
	rest, ok := strings.CutPrefix(name, NamePrefix)
	if !ok {
		return errors.NewInvalidInputf(ErrCodeDerivedMetricInvalidInput, "name must start with %q", NamePrefix)
	}
	if !nameRegex.MatchString(rest) {
		return errors.NewInvalidInputf(ErrCodeDerivedMetricInvalidInput, "name after %q must be lowercase letters and digits in segments separated by . or _, starting with a letter", NamePrefix)
	}
	return nil
}

func validateSignal(signal telemetrytypes.Signal) error {
	if signal != telemetrytypes.SignalTraces && signal != telemetrytypes.SignalLogs {
		return errors.NewInvalidInputf(ErrCodeDerivedMetricInvalidInput, "signal must be %q or %q", telemetrytypes.SignalTraces.StringValue(), telemetrytypes.SignalLogs.StringValue())
	}
	return nil
}

func validateLabels(labels []string) error {
	if len(labels) > MaxLabels {
		return errors.NewInvalidInputf(ErrCodeDerivedMetricInvalidInput, "labels takes at most %d keys, got %d", MaxLabels, len(labels))
	}

	seen := make(map[string]struct{}, len(labels))
	for _, label := range labels {
		if label == "" {
			return errors.NewInvalidInputf(ErrCodeDerivedMetricInvalidInput, "labels must not contain an empty key")
		}
		if _, ok := seen[label]; ok {
			return errors.NewInvalidInputf(ErrCodeDerivedMetricInvalidInput, "labels contains %q more than once", label)
		}
		seen[label] = struct{}{}
	}
	return nil
}
