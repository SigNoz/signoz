package derivedmetrictypes

import (
	"strings"
	"time"

	"github.com/SigNoz/signoz/pkg/errors"
	qbtypes "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
)

// MaxCombinations is the most label combinations a definition may have seen
// over the last hour.
// TODO(namanv3): set from the load test on the metrics write path.
const MaxCombinations uint64 = 10_000

const combinationsLookback = time.Hour

// PostablePreview is the part of a definition the combination count reads.
type PostablePreview struct {
	Signal telemetrytypes.Signal `json:"signal" required:"true" description:"The signal measured: traces or logs."`
	Filter *qbtypes.Filter       `json:"filter" required:"true" nullable:"false" description:"The spans or log records measured, in the query builder filter grammar the explorer uses. An empty expression measures every span or log record."`
	Labels []string              `json:"labels" required:"true" nullable:"false" description:"The labels whose combinations are counted, at most 10; [] for none."`
}

type GettablePreview struct {
	Combinations    uint64 `json:"combinations" required:"true" description:"The number of label combinations among the spans or log records the filter matched over the last hour."`
	MaxCombinations uint64 `json:"maxCombinations" required:"true" description:"The most label combinations a definition may have; create refuses a definition above it."`
}

// ErrIfTooManyCombinations refuses a definition whose labels had more than
// MaxCombinations combinations over the last hour.
func ErrIfTooManyCombinations(combinations uint64) error {
	if combinations > MaxCombinations {
		return errors.Newf(errors.TypeInvalidInput, ErrCodeDerivedMetricTooManyCombinations, "labels have %d combinations over the last hour, above the limit of %d", combinations, MaxCombinations)
	}
	return nil
}

func NewGettablePreview(combinations uint64) *GettablePreview {
	return &GettablePreview{Combinations: combinations, MaxCombinations: MaxCombinations}
}

func (preview *PostablePreview) UnmarshalJSON(data []byte) error {
	type alias PostablePreview
	var decoded alias
	if err := decodeStrict(data, &decoded); err != nil {
		return err
	}
	*preview = PostablePreview(decoded)
	return preview.Validate()
}

func (preview *PostablePreview) Validate() error {
	if err := validateSignal(preview.Signal); err != nil {
		return err
	}
	if preview.Filter == nil {
		return errors.NewInvalidInputf(ErrCodeDerivedMetricInvalidInput, "filter is required")
	}
	if preview.Labels == nil {
		return errors.NewInvalidInputf(ErrCodeDerivedMetricInvalidInput, "labels is required; send [] for none")
	}
	return validateLabels(preview.Labels)
}

// NewCombinationsQuery counts the distinct values of the qualified labels
// across the spans or log records the filter matched over the last hour.
func NewCombinationsQuery(signal telemetrytypes.Signal, filter qbtypes.Filter, qualifiedLabels []string, now time.Time) *qbtypes.QueryRangeRequest {
	expression := "count_distinct(" + strings.Join(qualifiedLabels, ", ") + ")"

	var spec any = qbtypes.QueryBuilderQuery[qbtypes.TraceAggregation]{Name: "A", Signal: signal, Filter: &filter, Aggregations: []qbtypes.TraceAggregation{{Expression: expression}}}
	if signal == telemetrytypes.SignalLogs {
		spec = qbtypes.QueryBuilderQuery[qbtypes.LogAggregation]{Name: "A", Signal: signal, Filter: &filter, Aggregations: []qbtypes.LogAggregation{{Expression: expression}}}
	}

	return &qbtypes.QueryRangeRequest{
		Start:          uint64(now.Add(-combinationsLookback).UnixMilli()),
		End:            uint64(now.UnixMilli()),
		RequestType:    qbtypes.RequestTypeScalar,
		CompositeQuery: qbtypes.CompositeQuery{Queries: []qbtypes.QueryEnvelope{{Type: qbtypes.QueryTypeBuilder, Spec: spec}}},
	}
}

// ExtractCombinations reads the count from the response to a
// NewCombinationsQuery request. No rows means nothing matched.
func ExtractCombinations(response *qbtypes.QueryRangeResponse) (uint64, error) {
	if len(response.Data.Results) == 0 {
		return 0, nil
	}
	scalar, ok := response.Data.Results[0].(*qbtypes.ScalarData)
	if !ok {
		return 0, errors.NewInternalf(errors.CodeInternal, "label combinations query returned %T, not scalar data", response.Data.Results[0])
	}
	if len(scalar.Data) == 0 || len(scalar.Data[0]) == 0 {
		return 0, nil
	}

	switch value := scalar.Data[0][0].(type) {
	case uint64:
		return value, nil
	case int64:
		return uint64(value), nil
	case float64:
		return uint64(value), nil
	}
	return 0, errors.NewInternalf(errors.CodeInternal, "label combinations query returned a %T count", scalar.Data[0][0])
}
