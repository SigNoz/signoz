package derivedmetrictypes

import (
	"bytes"
	"encoding/json"
	"math"

	"github.com/swaggest/jsonschema-go"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/valuer"
)

// CountValueProgram adds one for every span or log record that matches.
const CountValueProgram = "1"

var (
	_ jsonschema.OneOfExposer = Aggregation{}
	_ jsonschema.Preparer     = Aggregation{}
)

var (
	AggregationKindCount     = AggregationKind{valuer.NewString("count")}
	AggregationKindSum       = AggregationKind{valuer.NewString("sum")}
	AggregationKindHistogram = AggregationKind{valuer.NewString("histogram")}
)

var (
	// defaultBucketsMs are the span metrics latency buckets, scaled to the unit
	// of a histogram that sets none.
	defaultBucketsMs = []float64{2, 4, 6, 8, 10, 50, 100, 200, 400, 800, 1000, 1400, 2000, 5000, 10_000, 15_000}

	unitsPerMillisecond = map[string]float64{"ns": 1e6, "us": 1e3, "µs": 1e3, "ms": 1, "s": 1e-3}
)

// Aggregation is what collectors do with each matching span or log record:
// count it, or add an attribute's value to a sum or a histogram.
type Aggregation struct {
	Kind AggregationKind `json:"kind" required:"true" description:"count, sum or histogram."`
	Spec any             `json:"spec" required:"true" description:"The settings for kind: empty for count, the attribute for sum, the attribute and buckets for histogram."`
}

// CountSpec is empty: a count adds one for every matching span or log record.
type CountSpec struct{}

type SumSpec struct {
	Attribute string `json:"attribute" required:"true" description:"The numeric span, log or resource attribute, or span or log field, to add up."`
}

type HistogramSpec struct {
	Attribute string    `json:"attribute" required:"true" description:"The numeric span, log or resource attribute, or span or log field, to bucket."`
	Buckets   []float64 `json:"buckets,omitempty" nullable:"true" description:"The bucket bounds, strictly increasing. Omitted with a unit of ns, us, ms or s, they are the span metrics latency buckets in that unit."`
}

type AggregationKind struct{ valuer.String }

func (Aggregation) JSONSchemaOneOf() []any {
	return []any{aggregationCount{}, aggregationSum{}, aggregationHistogram{}}
}

func (Aggregation) PrepareJSONSchema(schema *jsonschema.Schema) error {
	if schema.ExtraProperties == nil {
		schema.ExtraProperties = map[string]any{}
	}

	schema.ExtraProperties["x-signoz-discriminator"] = map[string]any{
		"propertyName": "kind",
		"mapping": map[string]string{
			AggregationKindCount.StringValue():     "#/components/schemas/DerivedmetrictypesAggregationCount",
			AggregationKindSum.StringValue():       "#/components/schemas/DerivedmetrictypesAggregationSum",
			AggregationKindHistogram.StringValue(): "#/components/schemas/DerivedmetrictypesAggregationHistogram",
		},
	}
	return nil
}

func (aggregation *Aggregation) UnmarshalJSON(data []byte) error {
	var envelope struct {
		Kind AggregationKind `json:"kind"`
		Spec json.RawMessage `json:"spec"`
	}
	if err := decodeStrict(data, &envelope); err != nil {
		return err
	}
	if len(envelope.Spec) == 0 || bytes.Equal(envelope.Spec, []byte("null")) {
		return errors.NewInvalidInputf(ErrCodeDerivedMetricInvalidInput, "aggregation.spec is required")
	}

	switch envelope.Kind {
	case AggregationKindCount:
		spec := CountSpec{}
		if err := decodeStrict(envelope.Spec, &spec); err != nil {
			return err
		}
		aggregation.Spec = spec
	case AggregationKindSum:
		spec := SumSpec{}
		if err := decodeStrict(envelope.Spec, &spec); err != nil {
			return err
		}
		aggregation.Spec = spec
	case AggregationKindHistogram:
		spec := HistogramSpec{}
		if err := decodeStrict(envelope.Spec, &spec); err != nil {
			return err
		}
		aggregation.Spec = spec
	default:
		return errors.NewInvalidInputf(ErrCodeDerivedMetricInvalidInput, "aggregation.kind must be one of %q, %q or %q", AggregationKindCount.StringValue(), AggregationKindSum.StringValue(), AggregationKindHistogram.StringValue())
	}
	aggregation.Kind = envelope.Kind
	return nil
}

// ExtractAttribute returns the attribute a sum or a histogram reads. A count
// reads none.
func (aggregation Aggregation) ExtractAttribute() (string, bool) {
	switch spec := aggregation.Spec.(type) {
	case SumSpec:
		return spec.Attribute, true
	case HistogramSpec:
		return spec.Attribute, true
	}
	return "", false
}

func (spec *SumSpec) UnmarshalJSON(data []byte) error {
	type alias SumSpec
	var decoded alias
	if err := decodeStrict(data, &decoded); err != nil {
		return err
	}
	if decoded.Attribute == "" {
		return errors.NewInvalidInputf(ErrCodeDerivedMetricInvalidInput, "aggregation.spec.attribute is required for a sum")
	}
	*spec = SumSpec(decoded)
	return nil
}

func (spec *HistogramSpec) UnmarshalJSON(data []byte) error {
	type alias HistogramSpec
	var decoded alias
	if err := decodeStrict(data, &decoded); err != nil {
		return err
	}
	if decoded.Attribute == "" {
		return errors.NewInvalidInputf(ErrCodeDerivedMetricInvalidInput, "aggregation.spec.attribute is required for a histogram")
	}
	if decoded.Buckets != nil && len(decoded.Buckets) == 0 {
		return errors.NewInvalidInputf(ErrCodeDerivedMetricInvalidInput, "aggregation.spec.buckets must not be empty")
	}
	for i, bound := range decoded.Buckets {
		if math.IsNaN(bound) || math.IsInf(bound, 0) {
			return errors.NewInvalidInputf(ErrCodeDerivedMetricInvalidInput, "aggregation.spec.buckets[%d] must be a finite number", i)
		}
		if i > 0 && bound <= decoded.Buckets[i-1] {
			return errors.NewInvalidInputf(ErrCodeDerivedMetricInvalidInput, "aggregation.spec.buckets must be strictly increasing")
		}
	}
	*spec = HistogramSpec(decoded)
	return nil
}

func (AggregationKind) Enum() []any {
	return []any{AggregationKindCount, AggregationKindSum, AggregationKindHistogram}
}

type aggregationCount struct {
	Kind AggregationKind `json:"kind" required:"true" description:"count: one for every matching span or log record."`
	Spec CountSpec       `json:"spec" required:"true" description:"Empty."`
}

type aggregationSum struct {
	Kind AggregationKind `json:"kind" required:"true" description:"sum: the attribute's value added up over the matching spans or log records."`
	Spec SumSpec         `json:"spec" required:"true" description:"The attribute to add up."`
}

type aggregationHistogram struct {
	Kind AggregationKind `json:"kind" required:"true" description:"histogram: the attribute's values in fixed buckets."`
	Spec HistogramSpec   `json:"spec" required:"true" description:"The attribute and the bucket bounds."`
}

// fillDefaultBuckets fills the buckets of a histogram that omits them, when
// unit is a time unit.
func (aggregation *Aggregation) fillDefaultBuckets(unit string) {
	spec, ok := aggregation.Spec.(HistogramSpec)
	if !ok || spec.Buckets != nil {
		return
	}
	scale, ok := unitsPerMillisecond[unit]
	if !ok {
		return
	}
	spec.Buckets = make([]float64, len(defaultBucketsMs))
	for i, bound := range defaultBucketsMs {
		spec.Buckets[i] = bound * scale
	}
	aggregation.Spec = spec
}

// decodeStrict rejects unknown fields. A nested UnmarshalJSON already says
// which field failed, so its error is returned as it is.
func decodeStrict(data []byte, target any) error {
	decoder := json.NewDecoder(bytes.NewReader(data))
	decoder.DisallowUnknownFields()
	if err := decoder.Decode(target); err != nil {
		if errors.Ast(err, errors.TypeInvalidInput) {
			return err
		}
		return errors.WrapInvalidInputf(err, ErrCodeDerivedMetricInvalidInput, "%s", err.Error())
	}
	return nil
}
