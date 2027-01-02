package querybuildertypesv5

import (
	"bytes"
	"encoding/json"
	"slices"
	"strings"

	"github.com/SigNoz/govaluate"
	"github.com/SigNoz/signoz/pkg/errors"
	signozjsonschema "github.com/SigNoz/signoz/pkg/jsonschema"
	"github.com/SigNoz/signoz/pkg/types/metrictypes"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/SigNoz/signoz/pkg/valuer"
	"github.com/swaggest/jsonschema-go"
)

type QueryEnvelope struct {
	Type QueryType `json:"type" description:"The kind of query the spec holds: builder_query, builder_ai_query, builder_formula, builder_trace_operator, promql or clickhouse_sql."`
	Spec any       `json:"spec" description:"The query specification; its shape is selected by type, and by signal for builder_query."`
}

// builderQuerySpec is a signal-discriminated oneOf of the three
// QueryBuilderQuery[T]; schema-only (runtime dispatch is in QueryEnvelope.UnmarshalJSON).
type builderQuerySpec struct{}

var (
	_ jsonschema.OneOfExposer = builderQuerySpec{}
	_ jsonschema.Preparer     = builderQuerySpec{}
)

func (builderQuerySpec) JSONSchemaOneOf() []any {
	return []any{
		QueryBuilderQuery[TraceAggregation]{},
		QueryBuilderQuery[LogAggregation]{},
		QueryBuilderQuery[MetricAggregation]{},
	}
}

func (builderQuerySpec) PrepareJSONSchema(s *jsonschema.Schema) error {
	if s.ExtraProperties == nil {
		s.ExtraProperties = map[string]any{}
	}
	s.ExtraProperties["x-signoz-discriminator"] = map[string]any{
		"propertyName": "signal",
		"mapping": map[string]string{
			telemetrytypes.SignalTraces.StringValue():  "#/components/schemas/Querybuildertypesv5QueryBuilderQueryGithubComSigNozSignozPkgTypesQuerybuildertypesQuerybuildertypesv5TraceAggregation",
			telemetrytypes.SignalLogs.StringValue():    "#/components/schemas/Querybuildertypesv5QueryBuilderQueryGithubComSigNozSignozPkgTypesQuerybuildertypesQuerybuildertypesv5LogAggregation",
			telemetrytypes.SignalMetrics.StringValue(): "#/components/schemas/Querybuildertypesv5QueryBuilderQueryGithubComSigNozSignozPkgTypesQuerybuildertypesQuerybuildertypesv5MetricAggregation",
		},
	}
	return nil
}

// queryEnvelopeBuilder is the OpenAPI schema for a builder_query QueryEnvelope
// (spec is the signal-discriminated builderQuerySpec). `type` is required:"true"
// on every variant so oapi-codegen renders the discriminator non-pointer.
type queryEnvelopeBuilder struct {
	Type QueryType        `json:"type" required:"true" description:"The type of the query."`
	Spec builderQuerySpec `json:"spec" description:"The builder query specification."`
}

// AIBuilderQuerySpec is the OpenAPI schema of an AI builder query: it adds
// aggregateOver and leaves out the builder query fields AI queries never read.
type AIBuilderQuerySpec QueryBuilderQuery[TraceAggregation]

func (AIBuilderQuerySpec) PrepareJSONSchema(s *jsonschema.Schema) error {
	for _, unused := range []string{"source", "bucketOptions", "limitBy", "secondaryAggregations"} {
		delete(s.Properties, unused)
	}

	pinBuilderSignal(s, telemetrytypes.SignalTraces)
	describePropertyForSignal(s, "signal", "AI builder queries always use traces. The signal can be omitted.")
	describePropertyForSignal(s, "filter", filterDescriptionsBySignal[telemetrytypes.SignalTraces])
	describePropertyForSignal(s, "aggregations", "The aggregations to compute, one result per entry, as expressions such as count(), p95(duration_nano) or sum(trace.total_tokens). Omit for raw and trace requests.")
	describePropertyForSignal(s, "selectFields", "The fields to return for each span in raw requests, in addition to timestamp, trace_id and span_id, which are always present. Ignored by other requests.")
	describePropertyForSignal(s, "cursor", "The opaque nextCursor value from a previous raw result, used to fetch the next page. Honored only by raw requests whose order starts with timestamp; every other request ignores it.")

	return nil
}

// queryEnvelopeBuilderAI is the OpenAPI schema for a builder_ai_query QueryEnvelope.
// The spec is always a traces builder query (the signal is implied by the type).
type queryEnvelopeBuilderAI struct {
	Type QueryType          `json:"type" required:"true" description:"The type of the query."`
	Spec AIBuilderQuerySpec `json:"spec" description:"The AI builder query specification."`
}

// queryEnvelopeFormula is the OpenAPI schema for a QueryEnvelope with type=builder_formula.
type queryEnvelopeFormula struct {
	Type QueryType           `json:"type" required:"true" description:"The type of the query."`
	Spec QueryBuilderFormula `json:"spec" description:"The formula specification."`
}

// queryEnvelopeJoin (builder_join) is deferred: its aggregations are an
// undiscriminable oneOf (see JoinAggregation in join.go). Re-add to
// JSONSchemaOneOf and the discriminator mapping when joins are supported.
// type queryEnvelopeJoin struct {
// 	Type QueryType        `json:"type" required:"true" description:"The type of the query."`
// 	Spec QueryBuilderJoin `json:"spec" description:"The join specification."`
// }

// queryEnvelopeTraceOperator is the OpenAPI schema for a QueryEnvelope with type=builder_trace_operator.
type queryEnvelopeTraceOperator struct {
	Type QueryType                 `json:"type" required:"true" description:"The type of the query."`
	Spec QueryBuilderTraceOperator `json:"spec" description:"The trace operator specification."`
}

// queryEnvelopePromQL is the OpenAPI schema for a QueryEnvelope with type=promql.
type queryEnvelopePromQL struct {
	Type QueryType `json:"type" required:"true" description:"The type of the query."`
	Spec PromQuery `json:"spec" description:"The PromQL query specification."`
}

// queryEnvelopeClickHouseSQL is the OpenAPI schema for a QueryEnvelope with type=clickhouse_sql.
type queryEnvelopeClickHouseSQL struct {
	Type QueryType       `json:"type" required:"true" description:"The type of the query."`
	Spec ClickHouseQuery `json:"spec" description:"The ClickHouse SQL query specification."`
}

var _ jsonschema.OneOfExposer = QueryEnvelope{}

// JSONSchemaOneOf returns the variants of the QueryEnvelope discriminated union.
func (QueryEnvelope) JSONSchemaOneOf() []any {
	return []any{
		queryEnvelopeBuilder{},
		queryEnvelopeBuilderAI{},
		queryEnvelopeFormula{},
		// queryEnvelopeJoin{}, // deferred — see commented queryEnvelopeJoin above
		queryEnvelopeTraceOperator{},
		queryEnvelopePromQL{},
		queryEnvelopeClickHouseSQL{},
	}
}

var _ jsonschema.Preparer = QueryEnvelope{}

// PrepareJSONSchema marks the envelope as a `type`-discriminated union;
// signoz.attachDiscriminators promotes it and strips the base properties.
func (QueryEnvelope) PrepareJSONSchema(s *jsonschema.Schema) error {
	if s.ExtraProperties == nil {
		s.ExtraProperties = map[string]any{}
	}
	s.ExtraProperties["x-signoz-discriminator"] = map[string]any{
		"propertyName": "type",
		"mapping": map[string]string{
			QueryTypeBuilder.StringValue():       "#/components/schemas/Querybuildertypesv5QueryEnvelopeBuilder",
			QueryTypeBuilderAI.StringValue():     "#/components/schemas/Querybuildertypesv5QueryEnvelopeBuilderAI",
			QueryTypeFormula.StringValue():       "#/components/schemas/Querybuildertypesv5QueryEnvelopeFormula",
			QueryTypeTraceOperator.StringValue(): "#/components/schemas/Querybuildertypesv5QueryEnvelopeTraceOperator",
			QueryTypePromQL.StringValue():        "#/components/schemas/Querybuildertypesv5QueryEnvelopePromQL",
			QueryTypeClickHouseSQL.StringValue(): "#/components/schemas/Querybuildertypesv5QueryEnvelopeClickHouseSQL",
		},
	}
	return nil
}

// implement custom json unmarshaler for the QueryEnvelope.
func (q *QueryEnvelope) UnmarshalJSON(data []byte) error {
	var shadow struct {
		Type QueryType       `json:"type"`
		Spec json.RawMessage `json:"spec"`
	}
	if err := signozjsonschema.Unmarshal(bytes.NewReader(data), &shadow, signozjsonschema.WithDisallowUnknownFields(true)); err != nil {
		return err
	}

	q.Type = shadow.Type

	// 2. Decode the spec based on the Type.
	switch shadow.Type {
	case QueryTypeBuilder, QueryTypeSubQuery:
		spec, err := UnmarshalBuilderQueryBySignal(shadow.Spec)
		if err != nil {
			return err
		}
		q.Spec = spec

	case QueryTypeBuilderAI:
		// the signal is implied by the type, so pin it
		var spec QueryBuilderQuery[TraceAggregation]
		if err := json.Unmarshal(shadow.Spec, &spec); err != nil {
			return err
		}
		spec.Signal = telemetrytypes.SignalTraces
		q.Spec = spec

	case QueryTypeFormula:
		var spec QueryBuilderFormula
		if err := json.Unmarshal(shadow.Spec, &spec); err != nil {
			return err
		}
		q.Spec = spec

	case QueryTypeJoin:
		var spec QueryBuilderJoin
		// TODO(srikanthccv): use json.Unmarshal here after implementing custom unmarshaler for QueryBuilderJoin
		if err := signozjsonschema.Unmarshal(bytes.NewReader(shadow.Spec), &spec, signozjsonschema.WithDisallowUnknownFields(true), signozjsonschema.WithUnknownFieldContext("join spec")); err != nil {
			return err
		}
		q.Spec = spec

	case QueryTypeTraceOperator:
		var spec QueryBuilderTraceOperator
		if err := json.Unmarshal(shadow.Spec, &spec); err != nil {
			return err
		}
		q.Spec = spec

	case QueryTypePromQL:
		var spec PromQuery
		// TODO(srikanthccv): use json.Unmarshal here after implementing custom unmarshaler for PromQuery
		if err := signozjsonschema.Unmarshal(bytes.NewReader(shadow.Spec), &spec, signozjsonschema.WithDisallowUnknownFields(true), signozjsonschema.WithUnknownFieldContext("PromQL spec")); err != nil {
			return err
		}
		q.Spec = spec

	case QueryTypeClickHouseSQL:
		var spec ClickHouseQuery
		// TODO(srikanthccv): use json.Unmarshal here after implementing custom unmarshaler for ClickHouseQuery
		if err := signozjsonschema.Unmarshal(bytes.NewReader(shadow.Spec), &spec, signozjsonschema.WithDisallowUnknownFields(true), signozjsonschema.WithUnknownFieldContext("ClickHouse SQL spec")); err != nil {
			return err
		}
		q.Spec = spec

	default:
		return errors.NewInvalidInputf(
			errors.CodeInvalidInput,
			"unknown query type %q",
			shadow.Type,
		).WithAdditional(
			"Valid query types are: builder_query, builder_ai_query, builder_sub_query, builder_formula, builder_join, builder_trace_operator, promql, clickhouse_sql",
		).WithSuggestions(errors.NewValidReferences(errors.NounQueryTypes, QueryType{}.Enum()...))
	}

	return nil
}

// UnmarshalBuilderQueryBySignal peeks at the "signal" field in the JSON data and
// unmarshals into the correct generic QueryBuilderQuery type. Returns the typed spec.
func UnmarshalBuilderQueryBySignal(data []byte) (any, error) {
	var header struct {
		Signal telemetrytypes.Signal `json:"signal"`
	}
	if err := json.Unmarshal(data, &header); err != nil {
		return nil, errors.NewInvalidInputf(
			errors.CodeInvalidInput,
			"cannot detect builder signal: %v",
			err,
		)
	}

	switch header.Signal {
	case telemetrytypes.SignalTraces:
		var spec QueryBuilderQuery[TraceAggregation]
		if err := json.Unmarshal(data, &spec); err != nil {
			return nil, err
		}
		return spec, nil
	case telemetrytypes.SignalLogs:
		var spec QueryBuilderQuery[LogAggregation]
		if err := json.Unmarshal(data, &spec); err != nil {
			return nil, err
		}
		return spec, nil
	case telemetrytypes.SignalMetrics:
		var spec QueryBuilderQuery[MetricAggregation]
		if err := json.Unmarshal(data, &spec); err != nil {
			return nil, err
		}
		return spec, nil
	default:
		return nil, errors.NewInvalidInputf(
			errors.CodeInvalidInput,
			"invalid signal %q",
			header.Signal.StringValue(),
		).WithSuggestions(errors.NewValidReferences(errors.NounSignals, telemetrytypes.Signal{}.Enum()...))
	}
}

type CompositeQuery struct {
	Queries []QueryEnvelope `json:"queries" description:"The queries to run, each wrapped in a type-discriminated envelope. Names must be unique; formulas and trace operators reference other queries by name."`
}

// ResultColumnKeys is what a scalar query yields per row, keyed the way the
// UI keys columns: an aggregation column is the query name, or
// queryName.expression when the query has several aggregations; a group
// column is a group-by key name.
type ResultColumnKeys struct {
	Aggregations map[string]struct{}
	Groups       map[string]struct{}
}

// CollectResultColumnKeys reports false when a query's columns are only known
// at run time, as for ClickHouse SQL and PromQL. A disabled query yields no
// aggregation column but keeps its group columns, since a formula over it
// still carries them.
func (c *CompositeQuery) CollectResultColumnKeys() (ResultColumnKeys, bool) {
	keys := ResultColumnKeys{Aggregations: map[string]struct{}{}, Groups: map[string]struct{}{}}
	for _, envelope := range c.Queries {
		if envelope.GetType() == QueryTypeClickHouseSQL || envelope.GetType() == QueryTypePromQL {
			return ResultColumnKeys{}, false
		}
		for _, key := range envelope.GetGroupBy() {
			keys.Groups[key.Name] = struct{}{}
		}
		if envelope.IsDisabled() {
			continue
		}
		expressions := envelope.GetAggregationExpressions()
		if len(expressions) <= 1 {
			keys.Aggregations[envelope.GetQueryName()] = struct{}{}
			continue
		}
		for _, expression := range expressions {
			// Metric aggregations have no expression and are keyed by the query name alone.
			if expression == "" {
				keys.Aggregations[envelope.GetQueryName()] = struct{}{}
				continue
			}
			keys.Aggregations[envelope.GetQueryName()+"."+expression] = struct{}{}
		}
	}
	return keys, true
}

// ValidateQueriesShareGroupBy rejects queries whose rows cannot join on their
// group-by keys. Order is ignored since rows join on sorted labels; disabled
// queries count, as formulas carry their keys.
func (c *CompositeQuery) ValidateQueriesShareGroupBy() error {
	var queries []QueryEnvelope
	for _, envelope := range c.Queries {
		if envelope.GetType() != QueryTypeFormula {
			queries = append(queries, envelope)
		}
	}
	for i := 1; i < len(queries); i++ {
		first, other := queries[0].GetGroupByKeyNames(), queries[i].GetGroupByKeyNames()
		slices.Sort(first)
		slices.Sort(other)
		if !slices.Equal(first, other) {
			return errors.NewInvalidInputf(errors.CodeInvalidInput, "queries must group by the same keys so their rows join; %q groups by [%s], %q groups by [%s]", queries[0].GetQueryName(), quoteKeyNames(first), queries[i].GetQueryName(), quoteKeyNames(other))
		}
	}
	return nil
}

func quoteKeyNames(names []string) string {
	quoted := make([]string, len(names))
	for i, name := range names {
		quoted[i] = "`" + name + "`"
	}
	return strings.Join(quoted, ", ")
}

// PrepareJSONSchema adds description to the CompositeQuery schema.
func (c *CompositeQuery) PrepareJSONSchema(schema *jsonschema.Schema) error {
	schema.WithDescription("Composite query containing one or more query envelopes. Each query envelope specifies its type and corresponding spec.")
	return nil
}

// UnmarshalJSON implements custom JSON unmarshaling to provide better error messages.
func (c *CompositeQuery) UnmarshalJSON(data []byte) error {
	type Alias CompositeQuery

	// First do a normal unmarshal without DisallowUnknownFields
	var temp Alias
	if err := json.Unmarshal(data, &temp); err != nil {
		return err
	}

	// Then check for unknown fields at this level only
	var check map[string]json.RawMessage
	if err := json.Unmarshal(data, &check); err != nil {
		return err
	}

	// Valid field names are derived from the struct itself so this stays in
	// sync with the schema (and the generated OpenAPI spec) automatically.
	fieldNames := signozjsonschema.JSONFieldNames((*CompositeQuery)(nil))
	validFields := make(map[string]bool, len(fieldNames))
	for _, f := range fieldNames {
		validFields[f] = true
	}

	for field := range check {
		if !validFields[field] {
			unknownFieldErr := errors.NewInvalidInputf(
				errors.CodeInvalidInput,
				"unknown field %q in composite query",
				field,
			).WithAdditional(
				"Valid fields are: " + strings.Join(fieldNames, ", "),
			).WithSuggestions(errors.NewSuggestionsOnLevenshteinDistance(field, errors.NounFields, fieldNames)...)
			return unknownFieldErr
		}
	}

	*c = CompositeQuery(temp)
	return nil
}

type VariableType struct{ valuer.String }

var (
	QueryVariableType   = VariableType{valuer.NewString("query")}
	DynamicVariableType = VariableType{valuer.NewString("dynamic")}
	CustomVariableType  = VariableType{valuer.NewString("custom")}
	TextBoxVariableType = VariableType{valuer.NewString("text")}
)

// Enum returns the acceptable values for VariableType.
func (VariableType) Enum() []any {
	return []any{
		QueryVariableType,
		DynamicVariableType,
		CustomVariableType,
		TextBoxVariableType,
	}
}

type VariableItem struct {
	Type  VariableType `json:"type" description:"The kind of dashboard variable: query, dynamic, custom or text."`
	Value any          `json:"value" description:"The selected value: a string, number or boolean, or a list of them for multi-select variables. The string __all__ is special only for dynamic variables in builder filters and PromQL, where it removes the condition that references the variable; query, custom and text variables, and ClickHouse SQL for every type, substitute it literally."`
}

var _ jsonschema.Preparer = VariableItem{}

// PrepareJSONSchema types `value` as a scalar-or-scalar-list instead of an
// untyped {}. The Go field stays `any`; this only shapes the generated schema.
func (VariableItem) PrepareJSONSchema(s *jsonschema.Schema) error {
	if _, ok := s.Properties["value"]; !ok {
		return nil
	}

	item := jsonschema.Schema{}
	item.OneOf = []jsonschema.SchemaOrBool{
		jsonschema.String.ToSchemaOrBool(),
		jsonschema.Number.ToSchemaOrBool(),
		jsonschema.Boolean.ToSchemaOrBool(),
	}

	list := jsonschema.Schema{}
	list.WithType(jsonschema.Array.Type())
	items := jsonschema.Items{}
	items.WithSchemaOrBool(item.ToSchemaOrBool())
	list.WithItems(items)

	value := jsonschema.Schema{}
	value.Description = propertyDescription(s, "value")
	value.OneOf = []jsonschema.SchemaOrBool{
		jsonschema.String.ToSchemaOrBool(),
		jsonschema.Number.ToSchemaOrBool(),
		jsonschema.Boolean.ToSchemaOrBool(),
		list.ToSchemaOrBool(),
	}
	s.Properties["value"] = value.ToSchemaOrBool()

	return nil
}

type QueryRangeRequest struct {
	SchemaVersion  string                  `json:"schemaVersion" description:"The version of the request payload schema, currently v1."`
	Start          uint64                  `json:"start" description:"The inclusive start of the time range as a Unix timestamp in milliseconds."`
	End            uint64                  `json:"end" description:"The end of the time range as a Unix timestamp in milliseconds; must be greater than start except for raw_stream requests."`
	RequestType    RequestType             `json:"requestType" description:"The shape of the result: scalar, time_series, raw, raw_stream, trace, distribution or heatmap. It decides which result type data.results carries."`
	CompositeQuery CompositeQuery          `json:"compositeQuery" description:"The queries to execute together; at least one is required and formulas may reference the others by name."`
	Variables      map[string]VariableItem `json:"variables,omitempty" description:"Dashboard variable values keyed by variable name. Builder filters substitute only the $name form and leave a quoted {{name}} unchanged; PromQL and ClickHouse SQL substitute $name, {{name}}, [[name]] and the Go template form {{.name}}."`

	NoCache bool `json:"noCache,omitempty" description:"When true, results are computed fresh instead of being served from the query result cache. Defaults to false."`

	FormatOptions *FormatOptions `json:"formatOptions,omitempty" description:"Post-processing applied to the result before it is returned."`
}

// PrepareJSONSchema adds description to the QueryRangeRequest schema.
func (q *QueryRangeRequest) PrepareJSONSchema(schema *jsonschema.Schema) error {
	schema.WithDescription("Request body for the v5 query range endpoint. Supports builder queries (traces, logs, metrics), formulas, trace operators, PromQL, and ClickHouse SQL queries.")
	return nil
}

func (r *QueryRangeRequest) StepIntervalForQuery(name string) (int64, error) {
	stepsMap := make(map[string]int64)
	for _, query := range r.CompositeQuery.Queries {
		switch spec := query.Spec.(type) {
		case QueryBuilderQuery[TraceAggregation]:
			stepsMap[spec.Name] = spec.StepInterval.Milliseconds()
		case QueryBuilderQuery[LogAggregation]:
			stepsMap[spec.Name] = spec.StepInterval.Milliseconds()
		case QueryBuilderQuery[MetricAggregation]:
			stepsMap[spec.Name] = spec.StepInterval.Milliseconds()
		case PromQuery:
			stepsMap[spec.Name] = spec.Step.Milliseconds()
		case QueryBuilderTraceOperator:
			stepsMap[spec.Name] = spec.StepInterval.Milliseconds()
		}
	}

	if step, ok := stepsMap[name]; ok {
		return step, nil
	}

	exprStr := ""

	for _, query := range r.CompositeQuery.Queries {
		switch spec := query.Spec.(type) {
		case QueryBuilderFormula:
			if spec.Name == name {
				exprStr = spec.Expression
			}
		}
	}

	expression, err := govaluate.NewEvaluableExpressionWithFunctions(exprStr, EvalFuncs())
	if err != nil {
		return 0, errors.NewInvalidInputf(errors.CodeInvalidInput, "failed to parse expression for formula query %q: %s", name, err.Error())
	}
	steps := []int64{}
	for _, v := range expression.Vars() {
		steps = append(steps, stepsMap[v])
	}
	return LCMList(steps), nil
}

func (r *QueryRangeRequest) NumAggregationForQuery(name string) int64 {
	numAgg := 0
	for _, query := range r.CompositeQuery.Queries {
		switch spec := query.Spec.(type) {
		case QueryBuilderQuery[TraceAggregation]:
			if spec.Name == name {
				numAgg += 1
			}
		case QueryBuilderQuery[LogAggregation]:
			if spec.Name == name {
				numAgg += 1
			}
		case QueryBuilderQuery[MetricAggregation]:
			if spec.Name == name {
				numAgg += 1
			}
		case QueryBuilderFormula:
			if spec.Name == name {
				numAgg += 1
			}
		}
	}
	return int64(numAgg)
}

// HasOrderSpecified returns true if any query has an explicit order provided.
func (r *QueryRangeRequest) HasOrderSpecified() bool {
	for _, query := range r.CompositeQuery.Queries {
		switch spec := query.Spec.(type) {
		case QueryBuilderQuery[TraceAggregation]:
			if len(spec.Order) > 0 {
				return true
			}
		case QueryBuilderQuery[LogAggregation]:
			if len(spec.Order) > 0 {
				return true
			}
		case QueryBuilderQuery[MetricAggregation]:
			if len(spec.Order) > 0 {
				return true
			}
		case QueryBuilderFormula:
			if len(spec.Order) > 0 {
				return true
			}
		}
	}
	return false
}

// UseDefaultOrderBy applies UseDefaultOrderByForListQuery to every query in the
// composite query when the request type is a list query (raw, raw_stream, trace).
func (r *QueryRangeRequest) UseDefaultOrderBy() {

	// Based on the request type, handle default order-bys
	switch r.RequestType {
	case RequestTypeRaw, RequestTypeRawStream, RequestTypeTrace:
		for idx := range r.CompositeQuery.Queries {
			r.CompositeQuery.Queries[idx].UseDefaultOrderByForListQuery()
		}
	}

}

// UseDefaultOrderByForListQuery applies a default timestamp-descending order
// for list/raw queries when no explicit order is specified. This is intended
// for raw data listing endpoints (e.g. export, list views) where a sensible
// default sort is needed, not for aggregation or timeseries queries.
func (q *QueryEnvelope) UseDefaultOrderByForListQuery() {
	if len(q.GetOrder()) > 0 {
		return
	}

	switch q.Spec.(type) {
	case QueryBuilderQuery[TraceAggregation],
		QueryBuilderTraceOperator:
		q.SetOrder(
			[]OrderBy{
				{
					Key: OrderByKey{
						TelemetryFieldKey: telemetrytypes.TelemetryFieldKey{
							Name:          "timestamp",
							Signal:        telemetrytypes.SignalTraces,
							FieldContext:  telemetrytypes.FieldContextSpan,
							FieldDataType: telemetrytypes.FieldDataTypeNumber,
						},
					},
					Direction: OrderDirectionDesc,
				},
			},
		)
	case QueryBuilderQuery[LogAggregation]:
		q.SetOrder(
			[]OrderBy{
				{
					Key: OrderByKey{
						TelemetryFieldKey: telemetrytypes.TelemetryFieldKey{
							Name:          "timestamp",
							Signal:        telemetrytypes.SignalLogs,
							FieldContext:  telemetrytypes.FieldContextLog,
							FieldDataType: telemetrytypes.FieldDataTypeNumber,
						},
					},
					Direction: OrderDirectionDesc,
				},
				{
					Key: OrderByKey{
						TelemetryFieldKey: telemetrytypes.TelemetryFieldKey{
							Name:          "id",
							Signal:        telemetrytypes.SignalLogs,
							FieldContext:  telemetrytypes.FieldContextLog,
							FieldDataType: telemetrytypes.FieldDataTypeString,
						},
					},
					Direction: OrderDirectionDesc,
				},
			},
		)
	}
}

// DefaultGroupByLimit caps groups for a group by query with no explicit limit. The query runs
// with one extra row so the querier can detect when the cap was hit and warn.
const DefaultGroupByLimit = 1000

// Normalize prepares scalar/time series group by queries: it makes the implicit order explicit
// and caps unbounded group by queries at DefaultGroupByLimit+1 rows, recording the implicit limit
// so the querier can trim and warn.
func (r *QueryRangeRequest) Normalize() {
	if r.RequestType != RequestTypeScalar && r.RequestType != RequestTypeTimeSeries {
		return
	}

	for idx := range r.CompositeQuery.Queries {
		qe := &r.CompositeQuery.Queries[idx]
		qe.UseDefaultGroupByOrder()

		if qe.GetLimit() == 0 && len(qe.GetGroupBy()) > 0 {
			qe.SetImplicitLimit(DefaultGroupByLimit)
			qe.SetLimit(DefaultGroupByLimit + 1)
		}
	}
}

// UseDefaultGroupByOrder defaults a log/trace group by query's order to the first aggregation
// descending (the SQL default) when none is set. Metrics order themselves.
func (q *QueryEnvelope) UseDefaultGroupByOrder() {

	if len(q.GetGroupBy()) == 0 {
		return
	}

	var aggExpr string

	switch spec := q.Spec.(type) {
	case QueryBuilderQuery[LogAggregation]:
		if len(spec.Aggregations) > 0 {
			aggExpr = spec.Aggregations[0].Expression
		}
	case QueryBuilderQuery[TraceAggregation]:
		if len(spec.Aggregations) > 0 {
			aggExpr = spec.Aggregations[0].Expression
		}
	default:
		return
	}

	order := q.GetOrder()

	if len(order) == 0 && aggExpr != "" {
		order = append(order, OrderBy{
			Key:       OrderByKey{TelemetryFieldKey: telemetrytypes.TelemetryFieldKey{Name: aggExpr}},
			Direction: OrderDirectionDesc,
		})
	}

	q.SetOrder(order)
}

func (r *QueryRangeRequest) FuncsForQuery(name string) []Function {
	funcs := []Function{}
	for _, query := range r.CompositeQuery.Queries {
		switch spec := query.Spec.(type) {
		case QueryBuilderQuery[TraceAggregation]:
			if spec.Name == name {
				funcs = spec.Functions
			}
		case QueryBuilderQuery[LogAggregation]:
			if spec.Name == name {
				funcs = spec.Functions
			}
		case QueryBuilderQuery[MetricAggregation]:
			if spec.Name == name {
				funcs = spec.Functions
			}
		case QueryBuilderFormula:
			if spec.Name == name {
				funcs = spec.Functions
			}
		}
	}
	return funcs
}

func (r *QueryRangeRequest) IsAnomalyRequest() (*QueryBuilderQuery[MetricAggregation], bool) {
	hasAnomaly := false
	var q QueryBuilderQuery[MetricAggregation]
	for _, query := range r.CompositeQuery.Queries {
		switch spec := query.Spec.(type) {
		// only metrics support anomaly right now
		case QueryBuilderQuery[MetricAggregation]:
			for _, f := range spec.Functions {
				if f.Name == FunctionNameAnomaly {
					hasAnomaly = true
					q = spec
				}
			}
		}
	}

	return &q, hasAnomaly
}

func (r *QueryRangeRequest) TraceOperatorQueryIndex() int {
	for idx, query := range r.CompositeQuery.Queries {
		switch query.Spec.(type) {
		case QueryBuilderTraceOperator:
			return idx
		}
	}
	return -1
}

// We do not support fill gaps for these queries. Maybe support in future?
func (r *QueryRangeRequest) SkipFillGaps(name string) bool {
	for _, query := range r.CompositeQuery.Queries {
		switch spec := query.Spec.(type) {
		case PromQuery:
			if spec.Name == name {
				return true
			}
		case ClickHouseQuery:
			if spec.Name == name {
				return true
			}
		}
	}
	return false
}

// UnmarshalJSON implements custom JSON unmarshaling to disallow unknown fields.
func (r *QueryRangeRequest) UnmarshalJSON(data []byte) error {
	// Define a type alias to avoid infinite recursion
	type Alias QueryRangeRequest

	// First do a normal unmarshal without DisallowUnknownFields to let nested structures handle their own validation
	var temp Alias
	if err := json.Unmarshal(data, &temp); err != nil {
		return err
	}

	// Then check for unknown fields at this level only
	var check map[string]json.RawMessage
	if err := json.Unmarshal(data, &check); err != nil {
		return err
	}

	// Valid field names are derived from the struct itself so this stays in
	// sync with the schema (and the generated OpenAPI spec) automatically.
	fieldNames := signozjsonschema.JSONFieldNames((*QueryRangeRequest)(nil))
	validFields := make(map[string]bool, len(fieldNames))
	for _, f := range fieldNames {
		validFields[f] = true
	}

	for field := range check {
		if !validFields[field] {
			unknownFieldErr := errors.NewInvalidInputf(
				errors.CodeInvalidInput,
				"unknown field %q",
				field,
			).WithAdditional(
				"Valid fields are: " + strings.Join(fieldNames, ", "),
			).WithSuggestions(errors.NewSuggestionsOnLevenshteinDistance(field, errors.NounFields, fieldNames)...)
			return unknownFieldErr
		}
	}

	// Copy the decoded values back to the original struct
	*r = QueryRangeRequest(temp)

	// Coerce the window to epoch milliseconds up front so every downstream
	// consumer (TimeRange, narrowWindowByTraceID, step interval, etc.) can
	// safely assume ms regardless of the resolution the caller sent.
	r.Start = ToMilliSecs(r.Start)
	r.End = ToMilliSecs(r.End)

	return nil
}

type FormatOptions struct {
	FillGaps               bool `json:"fillGaps,omitempty" description:"When true, every builder query and formula in a time_series result gets a zero value for each missing step, whatever its aggregation, so averages and percentiles read as zero where no data exists. PromQL and ClickHouse SQL queries keep their gaps. Defaults to false."`
	FormatTableResultForUI bool `json:"formatTableResultForUI,omitempty" description:"When true, scalar results from several queries are merged into one table keyed by their group-by columns. Defaults to false."`
}

func (r *QueryRangeRequest) GetQueriesSupportingZeroDefault() map[string]bool {
	canDefaultZeroAgg := func(expr string) bool {
		expr = strings.ToLower(expr)
		// only pure additive/counting operations should default to zero,
		// while statistical/analytical operations should show gaps when there's no data to analyze.
		// TODO(srikanthccv): use newExprVisitor for getting the function used in the expression
		if strings.HasPrefix(expr, "count(") ||
			strings.HasPrefix(expr, "count_distinct(") ||
			strings.HasPrefix(expr, "sum(") ||
			strings.HasPrefix(expr, "rate(") {
			return true
		}
		return false

	}

	canDefaultZero := make(map[string]bool)
	for _, q := range r.CompositeQuery.Queries {
		if q.Type == QueryTypeBuilder {
			switch spec := q.Spec.(type) {
			case QueryBuilderQuery[TraceAggregation]:
				if len(spec.Aggregations) == 1 && canDefaultZeroAgg(spec.Aggregations[0].Expression) {
					canDefaultZero[spec.Name] = true
				}
			case QueryBuilderQuery[LogAggregation]:
				if len(spec.Aggregations) == 1 && canDefaultZeroAgg(spec.Aggregations[0].Expression) {
					canDefaultZero[spec.Name] = true
				}
			case QueryBuilderQuery[MetricAggregation]:
				if len(spec.Aggregations) == 1 {
					timeAgg := spec.Aggregations[0].TimeAggregation

					if timeAgg == metrictypes.TimeAggregationCount ||
						timeAgg == metrictypes.TimeAggregationCountDistinct ||
						timeAgg == metrictypes.TimeAggregationRate ||
						timeAgg == metrictypes.TimeAggregationIncrease {
						canDefaultZero[spec.Name] = true
					}
				}
			}
		}
	}

	return canDefaultZero
}

type BucketOptions struct {
	Kind BucketsKind `json:"kind"`
	Spec any         `json:"spec"`
}

type BucketsKind struct {
	valuer.String
}

var (
	BucketsKindLinear = BucketsKind{valuer.NewString("linear")}
	BucketsKindLog    = BucketsKind{valuer.NewString("log")}
)

// Enum implements jsonschema.Enum.
func (BucketsKind) Enum() []any {
	return []any{
		BucketsKindLinear,
		BucketsKindLog,
	}
}

// LinearBucketsSpec divides (0, MaxValue] into NumBuckets equal bands.
type LinearBucketsSpec struct {
	// Everything above MaxValue is counted in the trailing overflow band. Evenly
	// spaced upper bounds have no top to divide without it, so it is required.
	MaxValue   float64 `json:"maxValue" required:"true" description:"The upper bound of the last regular band; values above it are counted in a trailing overflow band."`
	NumBuckets int     `json:"numBuckets,omitempty" description:"The number of evenly spaced bands between 0 and maxValue. A default applies when omitted or 0."`
}

// LogBucketsSpec spaces upper bounds at 2^Scale bands per doubling, the mapping
// an exponential histogram uses.
type LogBucketsSpec struct {
	// ClickHouse always buckets at MaxLogScale and the surplus is folded away
	// afterwards, so every Scale reads the same cache entry. MaxLogScale applies
	// when unset.
	Scale *int `json:"scale,omitempty" description:"The exponential histogram scale: 2^scale bands per doubling of the value. The maximum supported scale applies when omitted."`
}

func (b *BucketOptions) UnmarshalJSON(data []byte) error {
	var shadow struct {
		Kind BucketsKind     `json:"kind"`
		Spec json.RawMessage `json:"spec"`
	}
	if err := signozjsonschema.Unmarshal(bytes.NewReader(data), &shadow, signozjsonschema.WithDisallowUnknownFields(true)); err != nil {
		return err
	}

	b.Kind = shadow.Kind

	// An absent spec is a malformed pair rather than a request for defaults;
	// `"spec": {}` asks for those.
	if len(shadow.Spec) == 0 {
		return errors.NewInvalidInputf(errors.CodeInvalidInput,
			"bucketOptions spec is required, use an empty object for the kind's defaults")
	}

	switch shadow.Kind {
	case BucketsKindLinear:
		var spec LinearBucketsSpec
		if err := signozjsonschema.Unmarshal(bytes.NewReader(shadow.Spec), &spec, signozjsonschema.WithDisallowUnknownFields(true), signozjsonschema.WithUnknownFieldContext("linear buckets spec")); err != nil {
			return err
		}
		b.Spec = spec

	case BucketsKindLog:
		var spec LogBucketsSpec
		if err := signozjsonschema.Unmarshal(bytes.NewReader(shadow.Spec), &spec, signozjsonschema.WithDisallowUnknownFields(true), signozjsonschema.WithUnknownFieldContext("log buckets spec")); err != nil {
			return err
		}
		b.Spec = spec

	default:
		return errors.NewInvalidInputf(
			errors.CodeInvalidInput,
			"invalid bucketOptions kind: %s",
			shadow.Kind.StringValue(),
		).WithAdditional(
			"Valid bucket kinds are: linear, log",
		)
	}

	return nil
}

// bucketOptionsLinear and bucketOptionsLog are the OpenAPI schemas for the two
// BucketOptions variants. They have to be named types: the reflector turns an
// anonymous one into an inline subschema, leaving the discriminator mapping in
// PrepareJSONSchema pointing at components that were never emitted. `kind` is
// required:"true" on both so oapi-codegen renders the discriminator non-pointer.
type bucketOptionsLinear struct {
	Kind BucketsKind       `json:"kind" required:"true" description:"How the upper bounds are spaced."`
	Spec LinearBucketsSpec `json:"spec" required:"true" description:"The evenly spaced bucket specification."`
}

type bucketOptionsLog struct {
	Kind BucketsKind    `json:"kind" required:"true" description:"How the upper bounds are spaced."`
	Spec LogBucketsSpec `json:"spec" required:"true" description:"The logarithmic bucket specification."`
}

var _ jsonschema.OneOfExposer = BucketOptions{}

func (BucketOptions) JSONSchemaOneOf() []any {
	return []any{
		bucketOptionsLinear{},
		bucketOptionsLog{},
	}
}

var _ jsonschema.Preparer = BucketOptions{}

// PrepareJSONSchema marks the options as a `kind`-discriminated union;
// signoz.attachDiscriminators promotes it and strips the base properties.
func (BucketOptions) PrepareJSONSchema(s *jsonschema.Schema) error {
	if s.ExtraProperties == nil {
		s.ExtraProperties = map[string]any{}
	}
	s.ExtraProperties["x-signoz-discriminator"] = map[string]any{
		"propertyName": "kind",
		"mapping": map[string]string{
			BucketsKindLinear.StringValue(): "#/components/schemas/Querybuildertypesv5BucketOptionsLinear",
			BucketsKindLog.StringValue():    "#/components/schemas/Querybuildertypesv5BucketOptionsLog",
		},
	}
	return nil
}
