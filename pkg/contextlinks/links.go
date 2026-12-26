package contextlinks

import (
	"encoding/json"
	"maps"
	"net/url"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"time"

	"github.com/SigNoz/signoz/pkg/queryparser/queryfilterextractor"
	qbtypes "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
	"github.com/SigNoz/signoz/pkg/types/ruletypes"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
)

// sqlTemplateVar matches the {{.start_timestamp}} and {{name}} variables of a
// ClickHouse SQL query, which the SQL parser does not accept.
var sqlTemplateVar = regexp.MustCompile(`\{\{[^{}]*\}\}`)

// PrepareParamsForTracesV5 returns the traces explorer query params for the
// given range and filter; the traces explorer writes its time params in
// nanoseconds. queryType is builder_ai_query for the AI observability explorer.
func PrepareParamsForTracesV5(start, end time.Time, whereClause string, queryType qbtypes.QueryType) url.Values {
	return prepareExplorerParams("traces", telemetrytypes.SourceUnspecified, queryType, start.UnixNano(), end.UnixNano(), whereClause)
}

// PrepareParamsForLogsV5 returns the logs explorer query params for the given
// range and filter; the logs explorer writes its time params in milliseconds.
// source is "audit" for the audit logs explorer and empty for regular logs.
func PrepareParamsForLogsV5(start, end time.Time, whereClause string, source telemetrytypes.Source) url.Values {
	return prepareExplorerParams("logs", source, qbtypes.QueryTypeBuilder, start.UnixMilli(), end.UnixMilli(), whereClause)
}

// The end link is double encoded because otherwise a filter expression with `%` somewhere in it breaks.
func prepareExplorerParams(dataSource string, source telemetrytypes.Source, queryType qbtypes.QueryType, start, end int64, whereClause string) url.Values {
	// builder_query is the explorer default, so it is left out to keep existing links unchanged
	builderQueryType := ""
	if queryType != qbtypes.QueryTypeBuilder {
		builderQueryType = queryType.StringValue()
	}

	urlData := URLShareableCompositeQuery{
		QueryType: "builder",
		Builder: URLShareableBuilderQuery{
			QueryData: []LinkQuery{{
				DataSource:       dataSource,
				Source:           source.StringValue(),
				BuilderQueryType: builderQueryType,
				Filter:           &FilterExpression{Expression: whereClause},
			}},
			QueryFormulas: make([]string, 0),
		},
	}

	data, _ := json.Marshal(urlData)

	params := url.Values{}
	params.Set("compositeQuery", url.QueryEscape(string(data)))
	params.Set("startTime", strconv.FormatInt(start, 10))
	params.Set("endTime", strconv.FormatInt(end, 10))
	return params
}

func PrepareRuleFilterExpression(condition *ruletypes.RuleCondition, signal telemetrytypes.Signal, labels map[string]string) (string, telemetrytypes.Source, bool, error) {
	var expressions []string
	var source telemetrytypes.Source
	if condition != nil && condition.CompositeQuery != nil {
		names, err := resolveSelectedQueryNames(condition)
		if err != nil {
			return "", telemetrytypes.SourceUnspecified, false, err
		}
		switch signal {
		case telemetrytypes.SignalLogs:
			expressions, source = prepareFilterExpressions[qbtypes.LogAggregation](condition.CompositeQuery.Queries, names, signal, labels)
		case telemetrytypes.SignalTraces:
			expressions, source = prepareFilterExpressions[qbtypes.TraceAggregation](condition.CompositeQuery.Queries, names, signal, labels)
		}
		if len(expressions) == 0 {
			labels = renameSQLLabelsToKeys(condition.CompositeQuery.Queries, names, labels)
		}
	}

	switch {
	case len(expressions) == 0:
		// a ClickHouse SQL alert has no builder query; its link filters on the labels alone
		return PrepareFilterExpression(labels, "", nil), telemetrytypes.SourceUnspecified, false, nil
	case len(expressions) == 1:
		return expressions[0], source, true, nil
	case slices.Contains(expressions, ""):
		// an unfiltered formula input matches everything, so the merged filter does too
		return "", source, true, nil
	}
	// the explorer list views render one query only, so a formula's inputs merge into one filter
	return "(" + strings.Join(expressions, ") OR (") + ")", source, true, nil
}

func resolveSelectedQueryNames(condition *ruletypes.RuleCondition) ([]string, error) {
	selected := condition.SelectedQueryName()
	for _, query := range condition.CompositeQuery.Queries {
		if query.GetQueryName() != selected {
			continue
		}
		if formula, ok := query.Spec.(qbtypes.QueryBuilderFormula); ok {
			return formula.ExtractReferencedQueryNames()
		}
		return []string{selected}, nil
	}
	return nil, nil
}

func prepareFilterExpressions[T any](queries []qbtypes.QueryEnvelope, names []string, signal telemetrytypes.Signal, labels map[string]string) ([]string, telemetrytypes.Source) {
	var expressions []string
	var source telemetrytypes.Source
	for _, query := range queries {
		if query.Type != qbtypes.QueryTypeBuilder && query.Type != qbtypes.QueryTypeBuilderAI {
			continue
		}
		spec, ok := query.Spec.(qbtypes.QueryBuilderQuery[T])
		// spec.Disabled is deliberately not checked: a formula's inputs are
		// usually hidden in the UI but must still make it into the link
		if !ok || spec.Signal != signal || !slices.Contains(names, spec.Name) {
			continue
		}
		// TODO: support multiple related links when an alert spans multiple signals or sources.
		if len(expressions) == 0 {
			source = spec.Source
		}
		filterExpr := ""
		if spec.Filter != nil {
			filterExpr = spec.Filter.Expression
		}
		expressions = append(expressions, PrepareFilterExpression(labels, filterExpr, spec.GroupBy))
	}
	return expressions, source
}

// renameSQLLabelsToKeys names the labels of a selected ClickHouse SQL query
// after the keys their columns read, since the explorer filters on the key
// and not on the SQL alias: svc in `resources_string['service.name'] AS svc`
// becomes service.name. A label computed from more than one field has no key
// to filter on and is left out. A label read from a table column keeps its
// name, which is often the explorer key already, as in
// "resource_string_service$$name AS `service.name`".
func renameSQLLabelsToKeys(queries []qbtypes.QueryEnvelope, names []string, labels map[string]string) map[string]string {
	columns := map[string]queryfilterextractor.ColumnInfo{}
	for _, query := range queries {
		spec, ok := query.Spec.(qbtypes.ClickHouseQuery)
		if !ok || !slices.Contains(names, spec.Name) {
			continue
		}
		for _, column := range sqlGroupByColumns(spec.Query) {
			columns[column.GroupName()] = column
		}
	}
	if len(columns) == 0 {
		return labels
	}

	renamed := make(map[string]string, len(labels))
	for _, label := range slices.Sorted(maps.Keys(labels)) {
		key := label
		if column, ok := columns[label]; ok {
			if column.OriginField == "" {
				continue
			}
			// the column reads a map or JSON key, e.g. resources_string['service.name']
			if strings.Contains(column.OriginExpr, "'"+column.OriginField+"'") {
				key = column.OriginField
			}
		}
		// a label that is the key itself wins over an alias of the same key
		if _, ok := renamed[key]; ok && key != label {
			continue
		}
		renamed[key] = labels[label]
	}
	return renamed
}

// sqlGroupByColumns returns the GROUP BY columns of a ClickHouse SQL query, or
// none when the query cannot be parsed.
func sqlGroupByColumns(query string) (columns []queryfilterextractor.ColumnInfo) {
	// the third-party clickhouse sql parser can panic on certain inputs
	defer func() {
		if r := recover(); r != nil {
			columns = nil
		}
	}()

	result, err := queryfilterextractor.NewClickHouseFilterExtractor().Extract(sqlTemplateVar.ReplaceAllString(query, "0"))
	if err != nil {
		return nil
	}
	return result.GroupByColumns
}
