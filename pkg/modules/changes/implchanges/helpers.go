package implchanges

import (
	"context"
	"fmt"
	"strings"

	"github.com/SigNoz/signoz/pkg/querybuilder"
	qbtypes "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/SigNoz/signoz/pkg/valuer"
	"github.com/huandu/go-sqlbuilder"
)

// buildFilterClause compiles the resource-attribute filter for one signal.
// When any key in the expression has no resource-attribute match for the
// signal, it returns warnings and an empty clause so that signal contributes
// no records.
func (m *module) buildFilterClause(ctx context.Context, orgID valuer.UUID, signal telemetrytypes.Signal, filter *qbtypes.Filter, startMillis, endMillis int64) (*sqlbuilder.WhereClause, []string, error) {
	expression := ""
	if filter != nil {
		expression = strings.TrimSpace(filter.Expression)
	}
	if expression == "" {
		return sqlbuilder.NewWhereClause(), nil, nil
	}

	selectors := querybuilder.QueryStringToKeysSelectors(expression)
	for idx := range selectors {
		selectors[idx].Signal = signal
		selectors[idx].SelectorMatchType = telemetrytypes.FieldSelectorMatchTypeExact
	}

	keys, _, err := m.telemetryMetadataStore.GetKeysMulti(ctx, orgID, selectors)
	if err != nil {
		return nil, nil, err
	}

	warnings := missingResourceKeyWarnings(selectors, keys, signal)
	if len(warnings) > 0 {
		return sqlbuilder.NewWhereClause(), warnings, nil
	}

	resourceKeys := make(map[string][]*telemetrytypes.TelemetryFieldKey, len(keys))
	for name, entries := range keys {
		for _, entry := range entries {
			if entry.FieldContext == telemetrytypes.FieldContextResource {
				resourceKeys[name] = append(resourceKeys[name], entry)
			}
		}
	}

	opts := querybuilder.FilterExprVisitorOpts{
		Context:            ctx,
		Query:              querybuilder.NewQueryInfo(ctx, orgID, nil, signal, nil, querybuilder.ToNanoSecs(uint64(startMillis)), querybuilder.ToNanoSecs(uint64(endMillis))),
		Storage:            m.storage,
		Logger:             m.logger,
		FieldKeys:          resourceKeys,
		SkipFullTextFilter: true,
	}

	whereClause, err := querybuilder.PrepareWhereClause(expression, opts)
	if err != nil {
		return nil, nil, err
	}

	if whereClause.IsEmpty() {
		return sqlbuilder.NewWhereClause(), nil, nil
	}

	return whereClause.WhereClause, nil, nil
}

func missingResourceKeyWarnings(selectors []*telemetrytypes.FieldKeySelector, keys map[string][]*telemetrytypes.TelemetryFieldKey, signal telemetrytypes.Signal) []string {
	seen := map[string]bool{}
	warnings := make([]string, 0)
	for _, selector := range selectors {
		if seen[selector.Name] {
			continue
		}
		seen[selector.Name] = true

		if selector.FieldContext != telemetrytypes.FieldContextUnspecified && selector.FieldContext != telemetrytypes.FieldContextResource {
			warnings = append(warnings, missingResourceKeyWarning(selector.Name, signal))
			continue
		}
		if !hasResourceKey(keys[selector.Name]) {
			warnings = append(warnings, missingResourceKeyWarning(selector.Name, signal))
		}
	}
	return warnings
}

func hasResourceKey(keys []*telemetrytypes.TelemetryFieldKey) bool {
	for _, key := range keys {
		if key.FieldContext == telemetrytypes.FieldContextResource {
			return true
		}
	}
	return false
}

func missingResourceKeyWarning(name string, signal telemetrytypes.Signal) string {
	return fmt.Sprintf("filter key %q matches no resource attribute in signal %q", name, signal.StringValue())
}

func newWarning(messages []string) *qbtypes.QueryWarnData {
	if len(messages) == 0 {
		return nil
	}

	seen := make(map[string]bool, len(messages))
	unique := make([]string, 0, len(messages))
	additional := make([]qbtypes.QueryWarnDataAdditional, 0, len(messages))
	for _, message := range messages {
		if message == "" || seen[message] {
			continue
		}
		seen[message] = true
		unique = append(unique, message)
		additional = append(additional, qbtypes.QueryWarnDataAdditional{Message: message})
	}
	if len(unique) == 0 {
		return nil
	}

	return &qbtypes.QueryWarnData{
		Message:  strings.Join(unique, " "),
		Warnings: additional,
	}
}
