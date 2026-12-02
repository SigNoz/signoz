package querybuildertypesv5

import (
	"fmt"
	"math"
	"slices"
	"strings"
	"time"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/types/metrictypes"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
)

// maxEndTimeAhead tolerates client clock skew; anything further ahead is a malformed timestamp.
const maxEndTimeAhead = 24 * time.Hour

// getQueryIdentifier returns a friendly identifier for a query based on its type and name/content.
func getQueryIdentifier(envelope QueryEnvelope, index int) string {
	name := envelope.GetQueryName()

	var typeLabel string
	switch envelope.Type {
	case QueryTypeBuilder, QueryTypeSubQuery:
		typeLabel = "query"
	case QueryTypeFormula:
		typeLabel = "formula"
	case QueryTypeTraceOperator:
		typeLabel = "trace operator"
	case QueryTypeJoin:
		typeLabel = "join"
	case QueryTypePromQL:
		typeLabel = "PromQL query"
	case QueryTypeClickHouseSQL:
		typeLabel = "ClickHouse query"
	default:
		typeLabel = "query"
	}

	if name != "" {
		return fmt.Sprintf("%s '%s'", typeLabel, name)
	}
	return fmt.Sprintf("%s at position %d", typeLabel, index+1)
}

// wrapValidationError rewraps a validation failure as errorFormat % (contextIdentifier,
// innerMsg), carrying the inner error's additionals and suggestions onto the new error so
// the structured hints survive the rewrap.
func wrapValidationError(cause error, contextIdentifier string, errorFormat string) error {
	if cause == nil {
		return nil
	}

	_, _, innerMsg, _, _, additionals := errors.Unwrapb(cause)
	inner := errors.AsJSON(cause)

	newErr := errors.NewInvalidInputf(errors.CodeInvalidInput, errorFormat, contextIdentifier, innerMsg)

	if len(additionals) > 0 {
		newErr = newErr.WithAdditionals(additionals...)
	}

	if len(inner.Suggestions) > 0 {
		newErr = newErr.WithSuggestions(inner.Suggestions...)
	}

	return newErr
}

const (
	// Maximum limit for query results.
	MaxQueryLimit = 10000

	MaxNumBuckets = 512
)

// ValidationOption is a functional option for configuring validation behaviour.
type ValidationOption func(*validationConfig)

type validationConfig struct {
	skipLimitOffsetValidation      bool
	skipAggregationValidation      bool
	skipHavingValidation           bool
	skipAggregationOrderBy         bool
	skipSelectFieldValidation      bool
	skipGroupByValidation          bool
	withTimestampGroupByValidation bool
	withReduceToValidation         bool
}

func applyValidationOptions(opts []ValidationOption) validationConfig {
	cfg := validationConfig{}
	for _, opt := range opts {
		opt(&cfg)
	}
	return cfg
}

// SkipLimitOffsetValidation returns a ValidationOption that skips the limit and offset range checks.
// Use this when the caller has already validated limits and offsets with different constraints.
func WithSkipLimitOffsetValidation() ValidationOption {
	return func(cfg *validationConfig) {
		cfg.skipLimitOffsetValidation = true
	}
}

// SkipAggregationValidation skips aggregation validation.
// Used for raw/trace request types where aggregations are not required.
func WithSkipAggregationValidation() ValidationOption {
	return func(cfg *validationConfig) {
		cfg.skipAggregationValidation = true
	}
}

// SkipHavingValidation skips having-clause validation.
// Used for raw/trace request types where having clauses do not apply.
func WithSkipHavingValidation() ValidationOption {
	return func(cfg *validationConfig) {
		cfg.skipHavingValidation = true
	}
}

// SkipAggregationOrderBy skips the aggregation-specific order-by key validation.
// Used for raw/trace request types where order-by keys are not restricted to group-by or aggregation keys.
func WithSkipAggregationOrderBy() ValidationOption {
	return func(cfg *validationConfig) {
		cfg.skipAggregationOrderBy = true
	}
}

// SkipSelectFieldValidation skips select-field validation.
// Used for aggregation request types where select fields do not apply.
func WithSkipSelectFieldValidation() ValidationOption {
	return func(cfg *validationConfig) {
		cfg.skipSelectFieldValidation = true
	}
}

// SkipGroupByValidation skips group-by validation.
// Used for raw/trace request types where group-by does not apply.
func WithSkipGroupByValidation() ValidationOption {
	return func(cfg *validationConfig) {
		cfg.skipGroupByValidation = true
	}
}

// WithTimestampGroupByValidation enables validation to disallow grouping by timestamp field.
func WithTimestampGroupByValidation() ValidationOption {
	return func(cfg *validationConfig) {
		cfg.withTimestampGroupByValidation = true
	}
}

// WithReduceToValidation enables validation that metric aggregations carry a
// valid reduceTo operator. Used for scalar request types, where the time
// series produced by a metric query must be reduced to a single value.
func WithReduceToValidation() ValidationOption {
	return func(cfg *validationConfig) {
		cfg.withReduceToValidation = true
	}
}

// Validate performs preliminary validation on QueryBuilderQuery.
func (q *QueryBuilderQuery[T]) Validate(opts ...ValidationOption) error {
	cfg := applyValidationOptions(opts)

	if err := q.validateSignal(); err != nil {
		return err
	}

	if err := q.validateAggregations(cfg); err != nil {
		return err
	}

	if err := q.validateGroupBy(cfg); err != nil {
		return err
	}

	if err := q.validateLimitAndPagination(cfg); err != nil {
		return err
	}

	if err := q.validateFunctions(); err != nil {
		return err
	}

	if err := q.validateSecondaryAggregations(); err != nil {
		return err
	}

	if err := q.validateOrderBy(cfg); err != nil {
		return err
	}

	if err := q.validateSelectFields(cfg); err != nil {
		return err
	}

	return nil
}

func (q *QueryBuilderQuery[T]) validateSelectFields(cfg validationConfig) error {
	if cfg.skipSelectFieldValidation {
		return nil
	}

	// isRoot and isEntryPoint are returned by the Metadata API, so if someone sends them, we have to reject the request.
	for _, v := range q.SelectFields {
		if v.Name == "isRoot" || v.Name == "isEntryPoint" {
			return errors.NewInvalidInputf(
				errors.CodeInvalidInput,
				"isRoot and isEntryPoint fields are not supported in selectFields",
			)
		}
	}
	return nil
}

func (q *QueryBuilderQuery[T]) validateGroupBy(cfg validationConfig) error {
	if cfg.skipGroupByValidation {
		return nil
	}
	for idx, item := range q.GroupBy {
		if item.Name == "" {
			return errors.NewInvalidInputf(
				errors.CodeInvalidInput, "invalid empty key name for group by at index %d", idx,
			)
		}
		if cfg.withTimestampGroupByValidation && item.Name == "timestamp" {
			return errors.NewInvalidInputf(
				errors.CodeInvalidInput, "group by on timestamp is not allowed",
			)
		}
	}
	return nil
}

func (q *QueryBuilderQuery[T]) validateSignal() error {
	// Signal validation is handled during unmarshaling in req.go
	// Valid signals are: metrics, traces, logs
	switch q.Signal {
	case telemetrytypes.SignalMetrics,
		telemetrytypes.SignalTraces,
		telemetrytypes.SignalLogs,
		telemetrytypes.SignalUnspecified: // Empty is allowed for backward compatibility
		return nil
	default:
		return errors.NewInvalidInputf(
			errors.CodeInvalidInput,
			"invalid signal type: %s",
			q.Signal,
		).WithAdditional(
			"Valid signals are: metrics, traces, logs",
		)
	}
}

func (q *QueryBuilderQuery[T]) validateAggregations(cfg validationConfig) error {
	if cfg.skipAggregationValidation {
		return nil
	}

	// At least one aggregation required for aggregation queries, even if
	// they are disabled, usually because they are used in formula
	// regardless of use in formula, it's invalid to have empty Aggregations
	// for aggregation request
	if len(q.Aggregations) == 0 {
		return errors.NewInvalidInputf(
			errors.CodeInvalidInput,
			"at least one aggregation is required",
		)
		// TODO: add url with docs
	}

	// Check for duplicate aliases
	aliases := make(map[string]bool)
	for i, agg := range q.Aggregations {
		// Type-specific validation based on T
		switch v := any(agg).(type) {
		case MetricAggregation:
			if v.MetricName == "" {
				aggId := fmt.Sprintf("aggregation #%d", i+1)
				if q.Name != "" {
					aggId = fmt.Sprintf("aggregation #%d in query '%s'", i+1, q.Name)
				}
				return errors.NewInvalidInputf(
					errors.CodeInvalidInput,
					"metric name is required for %s",
					aggId,
				)
			}
			if !v.SpaceAggregation.IsValid() {
				return errors.Newf(
					errors.TypeInvalidInput,
					errors.CodeInvalidInput,
					"invalid space aggregation, should be one of the following: [`sum`, `avg`, `min`, `max`, `count`, `p50`, `p75`, `p90`, `p95`, `p99`]",
				)
			}
			if cfg.withReduceToValidation && !v.ReduceTo.IsValid() {
				aggId := fmt.Sprintf("aggregation #%d", i+1)
				if q.Name != "" {
					aggId = fmt.Sprintf("aggregation #%d in query '%s'", i+1, q.Name)
				}
				if v.ReduceTo == ReduceToUnknown {
					return errors.NewInvalidInputf(
						errors.CodeInvalidInput,
						"reduceTo is required for %s for the scalar request type",
						aggId,
					).WithAdditional(
						"Metric queries produce a time series; scalar requests must specify how to reduce it to a single value. Valid values are: sum, count, avg, min, max, last, median",
					)
				}
				return errors.NewInvalidInputf(
					errors.CodeInvalidInput,
					"invalid reduceTo `%s` for %s",
					v.ReduceTo.StringValue(),
					aggId,
				).WithAdditional(
					"Valid values are: sum, count, avg, min, max, last, median",
				)
			}
		case TraceAggregation:
			if v.Expression == "" {
				aggId := fmt.Sprintf("aggregation #%d", i+1)
				if q.Name != "" {
					aggId = fmt.Sprintf("aggregation #%d in query '%s'", i+1, q.Name)
				}
				return errors.NewInvalidInputf(
					errors.CodeInvalidInput,
					"expression is required for trace %s",
					aggId,
				)
			}
			if v.Alias != "" {
				if aliases[v.Alias] {
					return errors.NewInvalidInputf(
						errors.CodeInvalidInput,
						"duplicate aggregation alias: %s",
						v.Alias,
					)
				}
				aliases[v.Alias] = true
			}
			if strings.Contains(strings.ToLower(v.Expression), " as ") {
				return errors.NewInvalidInputf(
					errors.CodeInvalidInput,
					"aliasing is not allowed in expression. Use `alias` field instead",
				)
			}
		case LogAggregation:
			if v.Expression == "" {
				aggId := fmt.Sprintf("aggregation #%d", i+1)
				if q.Name != "" {
					aggId = fmt.Sprintf("aggregation #%d in query '%s'", i+1, q.Name)
				}
				return errors.NewInvalidInputf(
					errors.CodeInvalidInput,
					"expression is required for log %s",
					aggId,
				)
			}
			if v.Alias != "" {
				if aliases[v.Alias] {
					return errors.NewInvalidInputf(
						errors.CodeInvalidInput,
						"duplicate aggregation alias: %s",
						v.Alias,
					)
				}
				aliases[v.Alias] = true
			}
			if strings.Contains(strings.ToLower(v.Expression), " as ") {
				return errors.NewInvalidInputf(
					errors.CodeInvalidInput,
					"aliasing is not allowed in expression. Use `alias` field instead",
				)
			}
		}
	}

	return nil
}

func (m MetricAggregation) ValidateForTypeAndTemporality() error {
	if m.SpaceAggregation.IsPercentile() && !m.Type.IsPercentileSpaceAggregationAllowed() {
		return errors.Newf(
			errors.TypeInvalidInput,
			errors.CodeInvalidInput,
			"invalid space aggregation `%s` for metric type `%s`, percentile space aggregations are only supported for `histogram`, `exponentialhistogram` metric types",
			m.SpaceAggregation.StringValue(),
			m.Type.StringValue(),
		)
	}
	// reading a step's distribution out of a cumulative sketch would mean
	// subtracting the previous point's sketch, which ClickHouse cannot do
	if m.Type == metrictypes.ExpHistogramType && m.Temporality != metrictypes.Delta {
		return errors.Newf(
			errors.TypeUnsupported,
			errors.CodeUnsupported,
			"metric `%s` is an exponential histogram recorded with `%s` temporality, which cannot be queried; only `delta` exponential histograms are supported",
			m.MetricName,
			m.Temporality.StringValue(),
		)
	}
	return nil
}

func (q *QueryBuilderQuery[T]) validateLimitAndPagination(cfg validationConfig) error {
	if cfg.skipLimitOffsetValidation {
		return nil
	}

	if q.Limit < 0 {
		return errors.NewInvalidInputf(
			errors.CodeInvalidInput,
			"limit must be non-negative, got %d",
			q.Limit,
		)
	}

	if q.Limit > MaxQueryLimit {
		return errors.NewInvalidInputf(
			errors.CodeInvalidInput,
			"limit exceeds maximum allowed value of %d",
			MaxQueryLimit,
		).WithAdditional(
			fmt.Sprintf("Provided limit: %d", q.Limit),
		)
	}

	// Validate offset
	if q.Offset < 0 {
		return errors.NewInvalidInputf(
			errors.CodeInvalidInput,
			"offset must be non-negative, got %d",
			q.Offset,
		)
	}

	if q.Offset > 0 && q.Limit == 0 {
		return errors.NewInvalidInputf(errors.CodeInvalidInput, "offset requires a limit")
	}

	return nil
}

func (q *QueryBuilderQuery[T]) validateFunctions() error {
	for i, fn := range q.Functions {
		if err := fn.Validate(); err != nil {
			fnId := fmt.Sprintf("function #%d", i+1)
			if q.Name != "" {
				fnId = fmt.Sprintf("function #%d in query '%s'", i+1, q.Name)
			}
			return wrapValidationError(err, fnId, "invalid %s: %s")
		}
	}
	return nil
}

func (q *QueryBuilderQuery[T]) validateSecondaryAggregations() error {
	for i, secAgg := range q.SecondaryAggregations {
		// Secondary aggregation expression can be empty - we allow it per requirements
		// Just validate structure
		if secAgg.Limit < 0 {
			secAggId := fmt.Sprintf("secondary aggregation #%d", i+1)
			if q.Name != "" {
				secAggId = fmt.Sprintf("secondary aggregation #%d in query '%s'", i+1, q.Name)
			}
			return errors.NewInvalidInputf(
				errors.CodeInvalidInput,
				"%s: limit must be non-negative",
				secAggId,
			)
		}
	}
	return nil
}

func (q *QueryBuilderQuery[T]) validateOrderBy(cfg validationConfig) error {
	for i, order := range q.Order {
		// Direction validation is handled by the OrderDirection type
		if order.Direction != OrderDirectionAsc && order.Direction != OrderDirectionDesc {
			orderId := fmt.Sprintf("order by clause #%d", i+1)
			if q.Name != "" {
				orderId = fmt.Sprintf("order by clause #%d in query '%s'", i+1, q.Name)
			}
			return errors.NewInvalidInputf(
				errors.CodeInvalidInput,
				"invalid direction for %s: %s",
				orderId,
				order.Direction.StringValue(),
			).WithAdditional(
				"Valid directions are: asc, desc",
			)
		}
	}

	if !cfg.skipAggregationOrderBy {
		return q.validateOrderByForAggregation()
	}

	// a raw order key resolves like a select field, so only an empty one is
	// invalid before resolution
	for i, order := range q.Order {
		if order.Key.Name == "" {
			orderID := fmt.Sprintf("order by clause #%d", i+1)
			if q.Name != "" {
				orderID = fmt.Sprintf("order by clause #%d in query '%s'", i+1, q.Name)
			}
			return errors.NewInvalidInputf(errors.CodeInvalidInput, "invalid empty key name for %s", orderID)
		}
	}

	return nil
}

// validateOrderByForAggregation validates order by clauses for aggregation queries
// For aggregation queries, order by can only reference:
// 1. Group by keys
// 2. Aggregation expressions or aliases
// 3. Aggregation index (0, 1, 2, etc.)
func (q *QueryBuilderQuery[T]) validateOrderByForAggregation() error {

	validOrderKeys := make(map[string]bool)

	for _, gb := range q.GroupBy {
		validOrderKeys[gb.Name] = true
	}

	for i, agg := range q.Aggregations {
		validOrderKeys[fmt.Sprintf("%d", i)] = true

		switch v := any(agg).(type) {
		case TraceAggregation:
			if v.Alias != "" {
				validOrderKeys[v.Alias] = true
			}
			validOrderKeys[v.Expression] = true
		case LogAggregation:
			if v.Alias != "" {
				validOrderKeys[v.Alias] = true
			}
			validOrderKeys[v.Expression] = true
		case MetricAggregation:
			// Also allow the generic __result pattern
			validOrderKeys["__result"] = true

			validOrderKeys[fmt.Sprintf("%s(%s)", v.SpaceAggregation.StringValue(), v.MetricName)] = true
			if v.TimeAggregation != metrictypes.TimeAggregationUnspecified {
				validOrderKeys[fmt.Sprintf("%s(%s)", v.TimeAggregation.StringValue(), v.MetricName)] = true
			}
			if v.TimeAggregation != metrictypes.TimeAggregationUnspecified && v.SpaceAggregation != metrictypes.SpaceAggregationUnspecified {
				validOrderKeys[fmt.Sprintf("%s(%s(%s))", v.SpaceAggregation.StringValue(), v.TimeAggregation.StringValue(), v.MetricName)] = true
			}
		}
	}

	for i, order := range q.Order {
		orderKey := order.Key.Name

		// Also check the context-prefixed key name for alias matching
		// This handles cases where user specifies alias like "span.count_" and
		// order by comes as FieldContext=span, Name=count_
		contextPrefixedKey := fmt.Sprintf("%s.%s", order.Key.FieldContext.StringValue(), order.Key.Name)

		if !validOrderKeys[orderKey] && !validOrderKeys[contextPrefixedKey] {
			orderId := fmt.Sprintf("order by clause #%d", i+1)
			if q.Name != "" {
				orderId = fmt.Sprintf("order by clause #%d in query '%s'", i+1, q.Name)
			}

			validKeys := []string{}
			for k := range validOrderKeys {
				validKeys = append(validKeys, k)
			}
			slices.Sort(validKeys)

			// Aggregation order-by keys are a small, exhaustive set (group-by keys,
			// aggregation aliases/expressions, indices, __result), so a "valid references"
			// list — unlike free-form field suggestions — is genuinely useful here.
			return errors.NewInvalidInputf(
				errors.CodeInvalidInput,
				"invalid order by key '%s' for %s",
				orderKey,
				orderId,
			).WithAdditional(
				fmt.Sprintf("For aggregation queries, order by can only reference group by keys, aggregation aliases/expressions, or aggregation indices. Valid keys are: %s", strings.Join(validKeys, ", ")),
			).WithSuggestions(errors.NewSuggestionsOnLevenshteinDistance(orderKey, errors.NounKeys, validKeys)...)
		}
	}

	return nil
}

// Validate validates the entire query range request.
func (r *QueryRangeRequest) Validate(opts ...ValidationOption) error {
	if err := r.validateTimeRange(); err != nil {
		return err
	}

	if err := r.validateRequestType(); err != nil {
		return err
	}
	opts = append(opts, GetValidationOptions(r.RequestType)...)

	if err := r.validateBucketCounting(); err != nil {
		return err
	}

	if err := r.validatePatterns(); err != nil {
		return err
	}

	// raw/trace request types don't support metric queries;
	// metrics are always aggregated and there is no raw form.
	if r.RequestType == RequestTypeRaw || r.RequestType == RequestTypeRawStream || r.RequestType == RequestTypeTrace {
		for _, envelope := range r.CompositeQuery.Queries {
			if envelope.GetSignal() == telemetrytypes.SignalMetrics {
				return errors.NewInvalidInputf(
					errors.CodeInvalidInput,
					"raw request type is not supported for metric queries",
				)
			}
		}
	}

	// Validate composite query
	if err := r.CompositeQuery.Validate(opts...); err != nil {
		return err
	}

	// Check if all queries are disabled
	if err := r.validateAllQueriesNotDisabled(); err != nil {
		return err
	}

	return nil
}

// ValidateRequestScope validates request-level invariants (not individual query
// specs) and returns the request type's ValidationOptions. The dry-run path uses
// this so per-query errors can be attributed individually via QueryEnvelope.Validate
// instead of failing fast like Validate does.
func (r *QueryRangeRequest) ValidateRequestScope() ([]ValidationOption, error) {
	if err := r.validateTimeRange(); err != nil {
		return nil, err
	}

	if err := r.validateRequestType(); err != nil {
		return nil, err
	}
	opts := GetValidationOptions(r.RequestType)

	if err := r.validateBucketCounting(); err != nil {
		return nil, err
	}

	if err := r.validatePatterns(); err != nil {
		return nil, err
	}

	if r.RequestType == RequestTypeRaw || r.RequestType == RequestTypeRawStream || r.RequestType == RequestTypeTrace {
		for _, envelope := range r.CompositeQuery.Queries {
			if envelope.GetSignal() == telemetrytypes.SignalMetrics {
				return nil, errors.NewInvalidInputf(errors.CodeInvalidInput, "raw request type is not supported for metric queries")
			}
		}
	}

	if len(r.CompositeQuery.Queries) == 0 {
		return nil, errors.NewInvalidInputf(errors.CodeInvalidInput, "at least one query is required")
	}

	// Builder query names must be unique across the composite query.
	queryNames := make(map[string]bool)
	for _, envelope := range r.CompositeQuery.Queries {
		if envelope.Type == QueryTypeBuilder || envelope.Type == QueryTypeSubQuery || envelope.Type == QueryTypeBuilderAI {
			name := envelope.GetQueryName()
			if name != "" {
				if queryNames[name] {
					return nil, errors.NewInvalidInputf(errors.CodeInvalidInput, "duplicate query name '%s'", name)
				}
				queryNames[name] = true
			}
		}
	}

	if err := r.validateAllQueriesNotDisabled(); err != nil {
		return nil, err
	}

	return opts, nil
}

// Validate parses the preview query-string parameters. Verbose defaults to true
// and accepts true/1/false/0; any other value is rejected.
func (p *QueryRangePreviewParams) Validate() (QueryRangePreviewOptions, error) {
	switch strings.ToLower(strings.TrimSpace(p.Verbose)) {
	case "", "true", "1":
		return QueryRangePreviewOptions{Verbose: true}, nil
	case "false", "0":
		return QueryRangePreviewOptions{Verbose: false}, nil
	}
	return QueryRangePreviewOptions{}, errors.NewInvalidInputf(errors.CodeInvalidInput, "invalid verbose value %q (allowed: true, false)", p.Verbose)
}

// Validate validates a single query envelope's spec — the per-query counterpart
// to ValidateRequestScope, letting the dry-run report errors independently.
func (e QueryEnvelope) Validate(opts ...ValidationOption) error {
	return validateQueryEnvelope(e, opts...)
}

// Enum is the one list of request types a query can use, so the spec and the
// suggestions agree with what is accepted.
func (r *QueryRangeRequest) validateRequestType() error {
	if slices.Contains(RequestType{}.Enum(), any(r.RequestType)) {
		return nil
	}
	if r.RequestType == RequestTypeUnknown {
		return errors.NewInvalidInputf(errors.CodeInvalidInput, "requestType is required").
			WithSuggestions(errors.NewValidReferences(errors.NounRequestTypes, RequestType{}.Enum()...))
	}
	return errors.NewInvalidInputf(errors.CodeInvalidInput, "request type %q is not supported", r.RequestType.StringValue()).
		WithSuggestions(errors.NewValidReferences(errors.NounRequestTypes, RequestType{}.Enum()...))
}

func (r *QueryRangeRequest) validateTimeRange() error {
	if r.RequestType == RequestTypeRawStream {
		return nil
	}
	if r.Start == 0 {
		return errors.NewInvalidInputf(errors.CodeInvalidInput, "start time is required")
	}
	if r.Start >= r.End {
		return errors.NewInvalidInputf(errors.CodeInvalidInput, "start time must be before end time")
	}
	if r.End > uint64(time.Now().Add(maxEndTimeAhead).UnixMilli()) {
		return errors.NewInvalidInputf(errors.CodeInvalidInput, "end time %s is too far in the future", time.UnixMilli(int64(r.End)).UTC().Format(time.RFC3339))
	}
	return nil
}

// validateAllQueriesNotDisabled validates that at least one query in the composite query is enabled.
func (r *QueryRangeRequest) validateAllQueriesNotDisabled() error {
	for _, envelope := range r.CompositeQuery.Queries {
		if !envelope.IsDisabled() {
			return nil
		}
	}

	return errors.NewInvalidInputf(
		errors.CodeInvalidInput,
		"all queries are disabled - at least one query must be enabled",
	)
}

// Validate performs validation on CompositeQuery.
func (c *CompositeQuery) Validate(opts ...ValidationOption) error {
	if len(c.Queries) == 0 {
		return errors.NewInvalidInputf(
			errors.CodeInvalidInput,
			"at least one query is required",
		)
	}

	// Track query names for uniqueness (only for builder queries)
	queryNames := make(map[string]bool)

	for i, envelope := range c.Queries {
		if err := validateQueryEnvelope(envelope, opts...); err != nil {
			queryId := getQueryIdentifier(envelope, i)
			return wrapValidationError(err, queryId, "invalid %s: %s")
		}

		// Check name uniqueness for builder queries
		if envelope.Type == QueryTypeBuilder || envelope.Type == QueryTypeSubQuery || envelope.Type == QueryTypeBuilderAI {
			name := envelope.GetQueryName()
			if name != "" {
				if queryNames[name] {
					return errors.NewInvalidInputf(
						errors.CodeInvalidInput,
						"duplicate query name '%s'",
						name,
					)
				}
				queryNames[name] = true
			}
		}
	}

	return nil
}

func validateQueryEnvelope(envelope QueryEnvelope, opts ...ValidationOption) error {
	switch envelope.Type {
	case QueryTypeBuilder, QueryTypeSubQuery:
		switch spec := envelope.Spec.(type) {
		case QueryBuilderQuery[TraceAggregation]:
			return spec.Validate(opts...)
		case QueryBuilderQuery[LogAggregation]:
			return spec.Validate(opts...)
		case QueryBuilderQuery[MetricAggregation]:
			return spec.Validate(opts...)
		default:
			return errors.NewInvalidInputf(
				errors.CodeInvalidInput,
				"unknown query spec type",
			)
		}
	case QueryTypeBuilderAI:
		spec, ok := envelope.Spec.(QueryBuilderQuery[TraceAggregation])
		if !ok {
			return errors.NewInvalidInputf(
				errors.CodeInvalidInput,
				"invalid AI builder query spec",
			)
		}
		return spec.Validate(opts...)
	case QueryTypeFormula:
		spec, ok := envelope.Spec.(QueryBuilderFormula)
		if !ok {
			return errors.NewInvalidInputf(
				errors.CodeInvalidInput,
				"invalid formula spec",
			)
		}
		return spec.Validate()
	case QueryTypeJoin:
		_, ok := envelope.Spec.(QueryBuilderJoin)
		if !ok {
			return errors.NewInvalidInputf(
				errors.CodeInvalidInput,
				"invalid join spec",
			)
		}
		return nil
	case QueryTypeTraceOperator:
		spec, ok := envelope.Spec.(QueryBuilderTraceOperator)
		if !ok {
			return errors.NewInvalidInputf(
				errors.CodeInvalidInput,
				"invalid trace operator spec",
			)
		}
		if spec.Expression == "" {
			return errors.NewInvalidInputf(
				errors.CodeInvalidInput,
				"trace operator expression is required",
			)
		}
		return nil
	case QueryTypePromQL:
		spec, ok := envelope.Spec.(PromQuery)
		if !ok {
			return errors.NewInvalidInputf(
				errors.CodeInvalidInput,
				"invalid PromQL spec",
			)
		}
		if spec.Query == "" {
			return errors.NewInvalidInputf(
				errors.CodeInvalidInput,
				"PromQL query is required",
			)
		}
		return nil
	case QueryTypeClickHouseSQL:
		spec, ok := envelope.Spec.(ClickHouseQuery)
		if !ok {
			return errors.NewInvalidInputf(
				errors.CodeInvalidInput,
				"invalid ClickHouse SQL spec",
			)
		}
		if spec.Query == "" {
			return errors.NewInvalidInputf(
				errors.CodeInvalidInput,
				"ClickHouse SQL query is required",
			)
		}
		return nil
	default:
		return errors.NewInvalidInputf(
			errors.CodeInvalidInput,
			"unknown query type: %s",
			envelope.Type,
		).WithAdditional(
			"Valid query types are: builder_query, builder_ai_query, builder_sub_query, builder_formula, builder_join, promql, clickhouse_sql, trace_operator",
		).WithSuggestions(errors.NewValidReferences(errors.NounQueryTypes, QueryType{}.Enum()...))
	}
}

// PatternsMaxLimit is the most patterns a pattern request returns.
const PatternsMaxLimit = 1000

// validatePatterns checks a pattern request: one enabled logs builder query,
// which the request counts by pattern itself, so it takes no aggregation,
// having, or function.
func (r *QueryRangeRequest) validatePatterns() error {
	if r.RequestType != RequestTypePattern {
		return nil
	}
	if len(r.CompositeQuery.Queries) != 1 {
		return errors.NewInvalidInputf(errors.CodeInvalidInput,
			"pattern requests take exactly one logs builder query, got %d queries", len(r.CompositeQuery.Queries))
	}
	envelope := r.CompositeQuery.Queries[0]
	spec, ok := envelope.Spec.(QueryBuilderQuery[LogAggregation])
	if !ok || envelope.Type != QueryTypeBuilder || spec.Signal != telemetrytypes.SignalLogs {
		return errors.NewInvalidInputf(errors.CodeInvalidInput,
			"pattern requests support only a logs builder query, got %q", envelope.Type.StringValue())
	}
	switch {
	case spec.Disabled:
		return errors.NewInvalidInputf(errors.CodeInvalidInput, "the query of a pattern request can't be disabled")
	case len(spec.Aggregations) > 0:
		return errors.NewInvalidInputf(errors.CodeInvalidInput,
			"pattern requests count the logs of each pattern themselves, so the query takes no aggregations")
	case spec.Having != nil && spec.Having.Expression != "":
		return errors.NewInvalidInputf(errors.CodeInvalidInput, "pattern requests don't support having")
	case len(spec.Functions) > 0:
		return errors.NewInvalidInputf(errors.CodeInvalidInput, "pattern requests don't support functions")
	case len(spec.GroupBy) > 0:
		return errors.NewInvalidInputf(errors.CodeInvalidInput, "pattern requests don't support group by")
	case spec.Limit > PatternsMaxLimit:
		return errors.NewInvalidInputf(errors.CodeInvalidInput,
			"pattern requests return at most %d patterns, got limit %d", PatternsMaxLimit, spec.Limit)
	}
	return nil
}

func (r *QueryRangeRequest) validateBucketCounting() error {
	if !r.RequestType.CountsIntoBuckets() {
		for _, envelope := range r.CompositeQuery.Queries {
			if extractEnabledBucketOptions(envelope) != nil {
				return errors.NewInvalidInputf(
					errors.CodeInvalidInput,
					"bucketOptions are only supported for heatmap and distribution requests, got %s",
					r.RequestType.StringValue(),
				)
			}
		}
		return nil
	}

	if r.FormatOptions != nil && r.FormatOptions.FillGaps {
		return errors.NewInvalidInputf(errors.CodeInvalidInput,
			"fillGaps is not supported for %s requests: an absent column means collection stopped, which a zero-filled column would hide", r.RequestType.StringValue())
	}

	eventQueries := r.eventQueryNames()
	enabled := 0
	for _, envelope := range r.CompositeQuery.Queries {
		if err := extractEnabledBucketOptions(envelope).validateBucketOptions(); err != nil {
			return err
		}

		switch spec := envelope.Spec.(type) {
		case QueryBuilderQuery[MetricAggregation]:
			if err := validateBucketCountingQuery(r.RequestType, spec.Functions, spec.Having); err != nil {
				return err
			}
			if spec.Disabled {
				continue
			}
			enabled++
		case QueryBuilderFormula:
			if err := validateBucketCountingQuery(r.RequestType, spec.Functions, spec.Having); err != nil {
				return err
			}
			if spec.Disabled {
				continue
			}
			inputs, err := r.FormulaInputNames(spec)
			if err != nil {
				return err
			}
			if err := validateBucketCountingFormulaInputs(spec.Name, inputs, eventQueries); err != nil {
				return err
			}
			enabled++
		case ClickHouseQuery:
			if spec.Disabled {
				continue
			}
			enabled++
		case PromQuery:
			if spec.Disabled {
				continue
			}
			enabled++
		// An AI query decodes to the traces spec, so it lands here too.
		case QueryBuilderQuery[LogAggregation]:
			if err := validateEventHeatmapQuery(r.RequestType, spec.Functions, spec.Having, aggregationExpressions(spec.Aggregations), spec.Disabled); err != nil {
				return err
			}
			if spec.Disabled {
				continue
			}
			enabled++
		case QueryBuilderQuery[TraceAggregation]:
			if err := validateEventHeatmapQuery(r.RequestType, spec.Functions, spec.Having, aggregationExpressions(spec.Aggregations), spec.Disabled); err != nil {
				return err
			}
			if spec.Disabled {
				continue
			}
			enabled++
		default:
			return errors.NewInvalidInputf(errors.CodeInvalidInput,
				"%s requests support one builder query, one formula over them, one clickhouse query, or one promql query, got %q", r.RequestType.StringValue(), envelope.Type.StringValue())
		}
	}

	// A disabled query is a formula input rather than something to draw, so a
	// request can carry queries and still have none to render.
	switch {
	case len(r.CompositeQuery.Queries) == 0:
		return errors.NewInvalidInputf(errors.CodeInvalidInput,
			"at least one query is required")
	case enabled == 0:
		return errors.NewInvalidInputf(errors.CodeInvalidInput,
			"a %s needs one enabled query, but every query is disabled", r.RequestType.StringValue()).
			WithAdditional("Enable the query whose distribution you want to plot")
	case enabled > 1:
		return errors.NewInvalidInputf(errors.CodeInvalidInput,
			"%s requests take one enabled query, but %d are enabled", r.RequestType.StringValue(), enabled).
			WithAdditional(
				"Disable the queries you don't want to plot, keeping only the one whose distribution you want to show",
				"A formula can stay enabled with the queries it reads disabled",
			)
	}

	return nil
}

// extractEnabledBucketOptions returns the bucket axis a query asks for, nil for
// a disabled one: a heatmap draws the enabled query alone, so what the rest
// carry is never read. A promql or clickhouse query has no say in its axis and
// so has nowhere to state one.
func extractEnabledBucketOptions(envelope QueryEnvelope) *BucketOptions {
	var disabled bool
	var bucketOptions *BucketOptions

	switch spec := envelope.Spec.(type) {
	case QueryBuilderQuery[MetricAggregation]:
		disabled, bucketOptions = spec.Disabled, spec.BucketOptions
	case QueryBuilderQuery[LogAggregation]:
		disabled, bucketOptions = spec.Disabled, spec.BucketOptions
	case QueryBuilderQuery[TraceAggregation]:
		disabled, bucketOptions = spec.Disabled, spec.BucketOptions
	case QueryBuilderFormula:
		disabled, bucketOptions = spec.Disabled, spec.BucketOptions
	}

	if disabled {
		return nil
	}
	return bucketOptions
}

func (b *BucketOptions) validateBucketOptions() error {
	if b == nil {
		return nil
	}

	switch spec := b.Spec.(type) {
	case LinearBucketsSpec:
		if math.IsNaN(spec.MaxValue) || math.IsInf(spec.MaxValue, 0) || spec.MaxValue <= 0 {
			return errors.NewInvalidInputf(errors.CodeInvalidInput,
				"linear buckets need a finite maxValue greater than 0, got %v", spec.MaxValue)
		}
		if spec.NumBuckets < 0 || spec.NumBuckets > MaxNumBuckets {
			return errors.NewInvalidInputf(errors.CodeInvalidInput,
				"numBuckets must be between 1 and %d, got %d", MaxNumBuckets, spec.NumBuckets)
		}

	case LogBucketsSpec:
		if spec.Scale != nil && (*spec.Scale < MinLogScale || *spec.Scale > MaxLogScale) {
			return errors.NewInvalidInputf(errors.CodeInvalidInput,
				"scale must be between %d and %d, got %d", MinLogScale, MaxLogScale, *spec.Scale)
		}

	default:
		return errors.NewInvalidInputf(
			errors.CodeInvalidInput,
			"invalid bucketOptions kind: %s",
			b.Kind.StringValue(),
		).WithAdditional(
			"Valid bucket kinds are: linear, log",
		)
	}

	return nil
}

// validateBucketCountingQuery refuses the per-query settings that cannot mean
// anything once values are counted into buckets. It runs on disabled queries
// too: a disabled query is a formula input, so whatever it does still reaches
// the counts.
func validateBucketCountingQuery(requestType RequestType, functions []Function, having *Having) error {
	if len(functions) > 0 {
		return errors.NewInvalidInputf(errors.CodeInvalidInput,
			"functions are not supported for %s requests: a heatmap point is a count per bucket, not a single value", requestType.StringValue())
	}

	if having != nil && having.Expression != "" {
		return errors.NewInvalidInputf(errors.CodeInvalidInput,
			"having is not supported for %s requests: it filters individual cells, which breaks the cumulative differencing", requestType.StringValue())
	}

	return nil
}

// validateBucketCountingFormulaInputs refuses a formula reading a logs or
// traces query: their heatmaps count events per bucket, which a formula has no
// value per step to compute with.
func validateBucketCountingFormulaInputs(formulaName string, inputs []string, eventQueries map[string]bool) error {
	for _, name := range inputs {
		if eventQueries[name] {
			return errors.NewInvalidInputf(errors.CodeInvalidInput,
				"formula %q reads logs or traces query %q, but logs and traces heatmaps do not support formulas", formulaName, name)
		}
	}
	return nil
}

// eventQueryNames names the logs and traces queries of r.
func (r *QueryRangeRequest) eventQueryNames() map[string]bool {
	names := map[string]bool{}
	for _, envelope := range r.CompositeQuery.Queries {
		switch spec := envelope.Spec.(type) {
		case QueryBuilderQuery[LogAggregation]:
			names[spec.Name] = true
		case QueryBuilderQuery[TraceAggregation]:
			names[spec.Name] = true
		}
	}
	return names
}

// validateEventHeatmapQuery holds a logs or traces query to what a per-event
// heatmap can draw. A disabled query is not drawn, and with no formula to read
// it, never runs.
func validateEventHeatmapQuery(requestType RequestType, functions []Function, having *Having, expressions []string, disabled bool) error {
	if err := validateBucketCountingQuery(requestType, functions, having); err != nil {
		return err
	}

	if disabled {
		return nil
	}

	// Every aggregation carries its own Meta.Buckets, and a heatmap renders
	// against a single bucket axis.
	if len(expressions) != 1 {
		return errors.NewInvalidInputf(errors.CodeInvalidInput,
			"a heatmap renders one bucket axis, but the query has %d aggregations", len(expressions)).
			WithAdditional("Keep the one aggregation whose distribution you want to plot")
	}

	if _, ok := HeatmapAggregationField(expressions[0]); !ok {
		return errors.NewInvalidInputf(errors.CodeInvalidInput,
			"a logs or traces heatmap counts events by the field named as its aggregation, got %q", expressions[0]).
			WithAdditional("Use an aggregation such as duration_nano")
	}

	return nil
}

func aggregationExpressions[T LogAggregation | TraceAggregation](aggregations []T) []string {
	expressions := make([]string, len(aggregations))
	for i, aggregation := range aggregations {
		switch a := any(aggregation).(type) {
		case LogAggregation:
			expressions[i] = a.Expression
		case TraceAggregation:
			expressions[i] = a.Expression
		}
	}
	return expressions
}

func GetValidationOptions(requestType RequestType) []ValidationOption {
	switch requestType {
	case RequestTypeTimeSeries, RequestTypeHeatmap, RequestTypeDistribution:
		return []ValidationOption{WithSkipSelectFieldValidation(), WithTimestampGroupByValidation()}
	case RequestTypeScalar:
		return []ValidationOption{WithSkipSelectFieldValidation(), WithReduceToValidation()}
	case RequestTypeRaw, RequestTypeRawStream, RequestTypeTrace:
		return []ValidationOption{WithSkipAggregationValidation(), WithSkipHavingValidation(), WithSkipAggregationOrderBy(), WithSkipGroupByValidation()}
	case RequestTypePattern:
		return []ValidationOption{WithSkipAggregationValidation(), WithSkipHavingValidation(), WithSkipAggregationOrderBy(), WithSkipSelectFieldValidation()}
	default:
		return []ValidationOption{}
	}
}
