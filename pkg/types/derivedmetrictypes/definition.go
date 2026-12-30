package derivedmetrictypes

import (
	"regexp"
	"strings"
	"time"

	"github.com/uptrace/bun"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/types"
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
	ErrCodeDerivedMetricUnsupported   = errors.MustNewCode("derived_metric_unsupported")
	ErrCodeDerivedMetricInvalidInput  = errors.MustNewCode("derived_metric_invalid_input")
	ErrCodeDerivedMetricNotFound      = errors.MustNewCode("derived_metric_not_found")
	ErrCodeDerivedMetricAlreadyExists = errors.MustNewCode("derived_metric_already_exists")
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
	Filter      string                `bun:"filter,type:text,notnull,default:''" json:"filter" required:"true" description:"The spans or log records measured: an expr condition over the signal's fields, attributes['k'] and resource['k'], with SQL-style aliases such as AND, OR, IN, CONTAINS and =. Empty matches every span or log record."`
	Aggregation Aggregation           `bun:"aggregation,type:text,notnull" json:"aggregation" required:"true" description:"What each matching span or log record adds: count, or a value as a sum or a histogram."`
	Labels      Labels                `bun:"labels,type:text,notnull" json:"labels" required:"true" description:"The attributes that are the metric's labels."`
	DeletedAt   *time.Time            `bun:"deleted_at" json:"deletedAt" nullable:"true" description:"When the metric was stopped; null while it is active."`
}

type PostableDefinition struct {
	Name        string                `json:"name" required:"true" description:"The metric name, starting with signoz.derived.; fixed for the metric's life."`
	Description string                `json:"description" description:"The metric's description. Empty for none."`
	Unit        string                `json:"unit" description:"The metric's unit. With ns, us, ms or s, a histogram that omits its buckets gets the default set in that unit. Empty for none."`
	Signal      telemetrytypes.Signal `json:"signal" required:"true" description:"The signal measured: traces or logs."`
	Filter      *string               `json:"filter" required:"true" nullable:"false" description:"The spans or log records measured: an expr condition over the signal's fields, attributes['k'] and resource['k'], with SQL-style aliases such as AND, OR, IN, CONTAINS and =. Empty measures every span or log record."`
	Aggregation Aggregation           `json:"aggregation" required:"true" description:"What each matching span or log record adds: count, or a value as a sum or a histogram."`
	Labels      Labels                `json:"labels" required:"true" description:"The attributes that become the metric's labels, at most 10 across both lists. Every other attribute is summed away."`
}

// Labels are the attributes that become the metric's labels, by the map the
// collector reads each from.
type Labels struct {
	Attributes []string `json:"attributes" required:"true" nullable:"false" description:"Span or log attributes, read as attributes['k']; [] for none."`
	Resource   []string `json:"resource" required:"true" nullable:"false" description:"Resource attributes, read as resource['k']; [] for none."`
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
		"labels":      int64(len(definition.Labels.Attributes) + len(definition.Labels.Resource)),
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
		return errors.NewInvalidInputf(ErrCodeDerivedMetricInvalidInput, "filter is required; send \"\" to match every span or log record")
	}
	if err := compileFilter(postable.Signal, *postable.Filter); err != nil {
		return err
	}
	if postable.Aggregation.Spec == nil {
		return errors.NewInvalidInputf(ErrCodeDerivedMetricInvalidInput, "aggregation is required")
	}
	if spec, ok := postable.Aggregation.Spec.(HistogramSpec); ok && len(spec.Buckets) == 0 {
		return errors.NewInvalidInputf(ErrCodeDerivedMetricInvalidInput, "aggregation.spec.buckets is required for a histogram; it may be omitted only when unit is ns, us, ms or s")
	}
	if err := compileValue(postable.Signal, postable.Aggregation.extractValue()); err != nil {
		return err
	}
	// Labels.UnmarshalJSON refuses a missing list, so both are nil only when
	// labels itself was omitted or null.
	if postable.Labels.Attributes == nil && postable.Labels.Resource == nil {
		return errors.NewInvalidInputf(ErrCodeDerivedMetricInvalidInput, `labels is required; send {"attributes": [], "resource": []} for none`)
	}
	return nil
}

func (postable *PostableDefinition) ToDefinition(orgID valuer.UUID, createdBy string) *Definition {
	now := time.Now()

	return &Definition{
		Identifiable:  types.Identifiable{ID: valuer.GenerateUUID()},
		TimeAuditable: types.TimeAuditable{CreatedAt: now, UpdatedAt: now},
		UserAuditable: types.UserAuditable{CreatedBy: createdBy, UpdatedBy: createdBy},
		OrgID:         orgID,
		Name:          postable.Name,
		Description:   postable.Description,
		Unit:          postable.Unit,
		Signal:        postable.Signal,
		Filter:        *postable.Filter,
		Aggregation:   postable.Aggregation,
		Labels:        postable.Labels,
	}
}

func (labels *Labels) UnmarshalJSON(data []byte) error {
	// null leaves labels unset, as for the standard library's types.
	if string(data) == "null" {
		return nil
	}

	type alias Labels
	var decoded alias
	if err := decodeStrict(data, &decoded); err != nil {
		return err
	}

	if decoded.Attributes == nil {
		return errors.NewInvalidInputf(ErrCodeDerivedMetricInvalidInput, "labels.attributes is required; send [] for none")
	}
	if decoded.Resource == nil {
		return errors.NewInvalidInputf(ErrCodeDerivedMetricInvalidInput, "labels.resource is required; send [] for none")
	}
	if count := len(decoded.Attributes) + len(decoded.Resource); count > MaxLabels {
		return errors.NewInvalidInputf(ErrCodeDerivedMetricInvalidInput, "labels takes at most %d keys across attributes and resource, got %d", MaxLabels, count)
	}
	if err := validateLabelKeys("labels.attributes", decoded.Attributes); err != nil {
		return err
	}
	if err := validateLabelKeys("labels.resource", decoded.Resource); err != nil {
		return err
	}

	*labels = Labels(decoded)
	return nil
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

func validateLabelKeys(path string, keys []string) error {
	seen := make(map[string]struct{}, len(keys))
	for _, key := range keys {
		if key == "" {
			return errors.NewInvalidInputf(ErrCodeDerivedMetricInvalidInput, "%s must not contain an empty key", path)
		}
		if _, ok := seen[key]; ok {
			return errors.NewInvalidInputf(ErrCodeDerivedMetricInvalidInput, "%s contains %q more than once", path, key)
		}
		seen[key] = struct{}{}
	}
	return nil
}
