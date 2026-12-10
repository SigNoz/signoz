package ruletypes

import (
	"encoding/json"
	"fmt"
	"slices"
	"sort"
	"time"

	"github.com/SigNoz/signoz/pkg/errors"
	qbtypes "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

const (
	// how long before re-sending the alert.
	ResolvedRetention = 15 * time.Minute
	TestAlertPostFix  = "_TEST_ALERT"
	AlertTimeFormat   = "2006-01-02 15:04:05"
)

type Alert struct {
	State AlertState

	Labels      Labels
	Annotations Labels

	QueryResultLabels Labels

	GeneratorURL string

	// list of preferred receivers, e.g. slack
	Receivers []string

	Value      float64
	ActiveAt   time.Time
	FiredAt    time.Time
	ResolvedAt time.Time
	LastSentAt time.Time
	ValidUntil time.Time

	Missing      bool
	IsRecovering bool
}

type NamedAlert struct {
	Name string
	*Alert
}

func (a *Alert) NeedsSending(ts time.Time, resendDelay time.Duration) bool {
	if a.State == StatePending {
		return false
	}

	// if an alert has been resolved since the last send, resend it
	if a.ResolvedAt.After(a.LastSentAt) {
		return true
	}

	return a.LastSentAt.Add(resendDelay).Before(ts)
}

type PanelType struct {
	valuer.String
}

var (
	PanelTypeValue = PanelType{valuer.NewString("value")}
	PanelTypeTable = PanelType{valuer.NewString("table")}
	PanelTypeGraph = PanelType{valuer.NewString("graph")}
)

// Enum implements jsonschema.Enum; returns the acceptable values for PanelType.
func (PanelType) Enum() []any {
	return []any{
		PanelTypeValue,
		PanelTypeTable,
		PanelTypeGraph,
	}
}

func (p PanelType) Validate() error {
	switch p {
	case PanelTypeValue, PanelTypeTable, PanelTypeGraph:
		return nil
	default:
		return errors.NewInvalidInputf(errors.CodeInvalidInput, "condition.compositeQuery.panelType: unsupported value %q; must be one of value, table, graph", p.StringValue())
	}
}

func (p PanelType) ToThresholdKind() ThresholdKind {
	switch p {
	case PanelTypeTable:
		return TableThresholdKind
	case PanelTypeValue:
		return ValueThresholdKind
	default:
		return BasicThresholdKind
	}
}

func (p PanelType) ToQBRequestType() qbtypes.RequestType {
	switch p {
	case PanelTypeTable, PanelTypeValue:
		return qbtypes.RequestTypeScalar
	default:
		return qbtypes.RequestTypeTimeSeries
	}
}

// Note: this is used to represent the state of the alert query
// i.e the active tab which should be used to represent the selection

type QueryType struct {
	valuer.String
}

var (
	QueryTypeBuilder       = QueryType{String: valuer.NewString("builder")}
	QueryTypeClickHouseSQL = QueryType{valuer.NewString("clickhouse_sql")}
	QueryTypePromQL        = QueryType{valuer.NewString("promql")}
)

// Enum implements jsonschema.Enum; returns the acceptable values for QueryType.
func (QueryType) Enum() []any {
	return []any{
		QueryTypeBuilder,
		QueryTypeClickHouseSQL,
		QueryTypePromQL,
	}
}

func (q QueryType) Validate() error {
	switch q {
	case QueryTypeBuilder, QueryTypeClickHouseSQL, QueryTypePromQL:
		return nil
	default:
		return errors.NewInvalidInputf(errors.CodeInvalidInput, "condition.compositeQuery.queryType: unsupported value %q; must be one of builder, clickhouse_sql, promql", q.StringValue())
	}
}

type AlertCompositeQuery struct {
	Queries []qbtypes.QueryEnvelope `json:"queries" required:"true" description:"The queries to evaluate, at least one. Every envelope type must match queryType: builder_query and builder_formula for builder, promql for promql, clickhouse_sql for clickhouse_sql."`

	PanelType PanelType `json:"panelType" required:"true" description:"The panel the rule evaluates as: graph compares the series of a time series result, table the rows of a scalar result and value its one cell. Must match condition.thresholds.kind."`
	QueryType QueryType `json:"queryType" required:"true" description:"The query language of every query: builder, promql or clickhouse_sql."`
	Unit      string    `json:"unit,omitempty" description:"The unit of the query result, such as percent, ms or bytes. Used to format values in notifications and to convert thresholds given in a different targetUnit."`
}

// DeriveResultColumns derives, from the enabled queries, the columns the merged
// scalar result will carry, named as the query range API names them. A formula's
// rows carry the group-by keys of its inputs, enabled or not.
func (cq *AlertCompositeQuery) DeriveResultColumns() []qbtypes.ColumnDescriptor {
	var groups []string
	var aggregations []qbtypes.ColumnDescriptor
	for _, query := range cq.Queries {
		if query.IsDisabled() {
			continue
		}
		if formula, ok := query.Spec.(qbtypes.QueryBuilderFormula); ok {
			// an expression that does not parse is reported by the query validation
			inputs, _ := formula.ExtractReferencedQueryNames()
			for _, input := range cq.Queries {
				if slices.Contains(inputs, input.GetQueryName()) {
					groups = append(groups, input.GetGroupByKeyNames()...)
				}
			}
			aggregations = append(aggregations, qbtypes.ColumnDescriptor{TelemetryFieldKey: telemetrytypes.TelemetryFieldKey{Name: "__result"}, QueryName: formula.Name, Type: qbtypes.ColumnTypeAggregation})
			continue
		}
		groups = append(groups, query.GetGroupByKeyNames()...)
		for i, alias := range query.GetAggregationAliases() {
			if alias == "" {
				alias = fmt.Sprintf("__result_%d", i)
			}
			aggregations = append(aggregations, qbtypes.ColumnDescriptor{TelemetryFieldKey: telemetrytypes.TelemetryFieldKey{Name: alias}, QueryName: query.GetQueryName(), AggregationIndex: int64(i), Type: qbtypes.ColumnTypeAggregation})
		}
	}

	// group columns merge by name, as the table shows them
	slices.Sort(groups)
	columns := make([]qbtypes.ColumnDescriptor, 0, len(groups)+len(aggregations))
	for _, name := range slices.Compact(groups) {
		columns = append(columns, qbtypes.ColumnDescriptor{TelemetryFieldKey: telemetrytypes.TelemetryFieldKey{Name: name}, Type: qbtypes.ColumnTypeGroup})
	}
	return append(columns, aggregations...)
}

type RuleCondition struct {
	CompositeQuery     *AlertCompositeQuery `json:"compositeQuery" required:"true" description:"The queries whose result is compared against the thresholds."`
	AlertOnAbsent      bool                 `json:"alertOnAbsent" description:"Whether to fire a nodata alert when the query returns no data. Defaults to false."`
	AbsentFor          uint64               `json:"absentFor" description:"How many minutes without data pass before the nodata alert fires. Ignored unless alertOnAbsent is true."`
	Seasonality        Seasonality          `json:"seasonality,omitzero" description:"anomaly_rule only: the seasonal period the history is compared against, hourly, daily or weekly."`
	SelectedQuery      string               `json:"selectedQueryName,omitempty" description:"graph only: the name of the query whose result is evaluated, such as A or F1. Must match a query in compositeQuery. Refused on table and value, whose result is one table."`
	SelectedColumnName string               `json:"selectedColumnName,omitempty" description:"table only: the column of the result table the thresholds compare, named as the query range API names it: a group-by key, an aggregation alias, __result_N for an unaliased aggregation, __result for a formula, or a ClickHouse column. Refused on graph and value."`
	RequireMinPoints   bool                 `json:"requireMinPoints,omitempty" description:"graph only: whether a series is skipped until it has at least requiredNumPoints points in the window. Defaults to false."`
	RequiredNumPoints  int                  `json:"requiredNumPoints,omitempty" description:"The minimum number of points a series needs before it is evaluated. Must be greater than 0 when requireMinPoints is true."`
	Thresholds         *RuleThresholdData   `json:"thresholds" required:"true" description:"The thresholds to evaluate, as a kind and spec."`
}

func (rc *RuleCondition) SelectedQueryName() string {
	if rc.SelectedQuery != "" {
		return rc.SelectedQuery
	}
	if rc.CompositeQuery == nil {
		return ""
	}

	queryNames := map[string]struct{}{}

	for _, query := range rc.CompositeQuery.Queries {
		switch spec := query.Spec.(type) {
		case qbtypes.QueryBuilderQuery[qbtypes.TraceAggregation]:
			if !spec.Disabled {
				queryNames[spec.Name] = struct{}{}
			}
		case qbtypes.QueryBuilderQuery[qbtypes.LogAggregation]:
			if !spec.Disabled {
				queryNames[spec.Name] = struct{}{}
			}
		case qbtypes.QueryBuilderQuery[qbtypes.MetricAggregation]:
			if !spec.Disabled {
				queryNames[spec.Name] = struct{}{}
			}
		case qbtypes.QueryBuilderFormula:
			if !spec.Disabled {
				queryNames[spec.Name] = struct{}{}
			}
		case qbtypes.ClickHouseQuery:
			if !spec.Disabled {
				queryNames[spec.Name] = struct{}{}
			}
		case qbtypes.PromQuery:
			if !spec.Disabled {
				queryNames[spec.Name] = struct{}{}
			}
		}
	}

	// The following logic exists for backward compatibility
	// If there is no selected query, then
	// - check if F1 is present, if yes, return F1
	// - else return the query with max ascii value
	if _, ok := queryNames["F1"]; ok {
		return "F1"
	}
	keys := make([]string, 0, len(queryNames))
	for k := range queryNames {
		keys = append(keys, k)
	}
	if len(keys) == 0 {
		return ""
	}
	sort.Strings(keys)
	return keys[len(keys)-1]
}

// ShouldEval checks if the further series should be evaluated at all for alerts.
func (rc *RuleCondition) ShouldEval(series *qbtypes.TimeSeries) bool {
	return !rc.RequireMinPoints || len(series.Values) >= rc.RequiredNumPoints
}

// QueryType is a shorthand method to get query type.
func (rc *RuleCondition) QueryType() QueryType {
	return rc.CompositeQuery.QueryType
}

func (rc *RuleCondition) String() string {
	data, _ := json.Marshal(*rc)
	return string(data)
}
