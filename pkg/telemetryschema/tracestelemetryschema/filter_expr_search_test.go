package tracestelemetryschema

import (
	"context"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/huandu/go-sqlbuilder"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/flagger"
	"github.com/SigNoz/signoz/pkg/flagger/flaggertest"
	"github.com/SigNoz/signoz/pkg/instrumentation/instrumentationtest"
	"github.com/SigNoz/signoz/pkg/querybuilder"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

func TestFilterExprSearch(t *testing.T) {
	releaseTime := time.Date(2024, 1, 15, 10, 0, 0, 0, time.UTC)
	startNs := uint64(releaseTime.Add(-5 * time.Minute).UnixNano())
	endNs := uint64(releaseTime.Add(5 * time.Minute).UnixNano())

	// name and status_message
	spanSQL := "positionCaseInsensitiveUTF8(name, ?) > 0 OR positionCaseInsensitiveUTF8(status_message, ?) > 0"
	// attribute paths and the decoded strings and scalars of the JSON text when the JSON column is filled, else every key and value of the three maps
	attributeSQL := "if(notEmpty(attributes), " +
		"arrayExists(x -> positionCaseInsensitiveUTF8(x, ?) > 0, JSONAllPaths(attributes)) OR (positionCaseInsensitiveUTF8(toJSONString(attributes), ?) > 0 AND arrayExists(x -> positionCaseInsensitiveUTF8(x, ?) > 0, arrayMap(t -> if(startsWith(t, '\"'), JSONExtractString(t), t), extractAll(toJSONString(attributes), ?)))), " +
		"arrayExists(x -> positionCaseInsensitiveUTF8(x, ?) > 0, mapKeys(attributes_string)) OR arrayExists(x -> positionCaseInsensitiveUTF8(x, ?) > 0, mapValues(attributes_string)) OR " +
		"arrayExists(x -> positionCaseInsensitiveUTF8(x, ?) > 0, mapKeys(attributes_number)) OR arrayExists(x -> positionCaseInsensitiveUTF8(toString(x), ?) > 0, mapValues(attributes_number)) OR " +
		"arrayExists(x -> positionCaseInsensitiveUTF8(x, ?) > 0, mapKeys(attributes_bool)) OR arrayExists(x -> positionCaseInsensitiveUTF8(toString(x), ?) > 0, mapValues(attributes_bool)))"
	// the same for the resource column and its map
	resourceSQL := "if(notEmpty(resource), " +
		"arrayExists(x -> positionCaseInsensitiveUTF8(x, ?) > 0, JSONAllPaths(resource)) OR (positionCaseInsensitiveUTF8(toJSONString(resource), ?) > 0 AND arrayExists(x -> positionCaseInsensitiveUTF8(x, ?) > 0, arrayMap(t -> if(startsWith(t, '\"'), JSONExtractString(t), t), extractAll(toJSONString(resource), ?)))), " +
		"arrayExists(x -> positionCaseInsensitiveUTF8(x, ?) > 0, mapKeys(resources_string)) OR arrayExists(x -> positionCaseInsensitiveUTF8(x, ?) > 0, mapValues(resources_string)))"
	// each event's name and attribute keys and values
	eventSQL := "arrayExists(e -> positionCaseInsensitiveUTF8(JSONExtractString(e, 'name'), ?) > 0 OR " +
		"arrayExists(x -> positionCaseInsensitiveUTF8(x.1, ?) > 0 OR positionCaseInsensitiveUTF8(x.2, ?) > 0, JSONExtractKeysAndValues(e, 'attributeMap', 'String')), events)"
	// attributeArgs fills attributeSQL: the term for the paths, the term escaped as JSON text, the term and the token pattern for the decoded values, then the term for each of the six map checks.
	attributeArgs := func(term, escaped string) []any {
		return []any{term, escaped, term, jsonTokenPattern, term, term, term, term, term, term}
	}

	testCases := []struct {
		name          string
		query         string
		expectedQuery string
		expectedArgs  []any
		expectedTerms []querybuilder.SearchTerm
		expectedError string
	}{
		{
			name:          "Unscoped_SearchesEveryPart",
			query:         "search('worldpay')",
			expectedQuery: "WHERE (" + spanSQL + " OR " + attributeSQL + " OR " + resourceSQL + " OR " + eventSQL + ")",
			expectedArgs: slices.Concat(
				[]any{"worldpay", "worldpay"},
				attributeArgs("worldpay", "worldpay"),
				[]any{"worldpay", "worldpay", "worldpay", jsonTokenPattern, "worldpay", "worldpay"},
				[]any{"worldpay", "worldpay", "worldpay"},
			),
			expectedTerms: []querybuilder.SearchTerm{{Text: "worldpay"}},
		},
		{
			name:          "ScopedToSpan",
			query:         "search('declined', span)",
			expectedQuery: "WHERE (positionCaseInsensitiveUTF8(name, ?) > 0 OR positionCaseInsensitiveUTF8(status_message, ?) > 0)",
			expectedArgs:  []any{"declined", "declined"},
			expectedTerms: []querybuilder.SearchTerm{{Text: "declined", Contexts: []telemetrytypes.FieldContext{telemetrytypes.FieldContextSpan}}},
		},
		{
			name:          "ScopedToAttribute",
			query:         "search('visa', attribute)",
			expectedQuery: "WHERE (" + attributeSQL + ")",
			expectedArgs:  attributeArgs("visa", "visa"),
			expectedTerms: []querybuilder.SearchTerm{{Text: "visa", Contexts: []telemetrytypes.FieldContext{telemetrytypes.FieldContextAttribute}}},
		},
		{
			name:          "ScopedToResource",
			query:         "search('checkout', 'resource')",
			expectedQuery: "WHERE (" + resourceSQL + ")",
			expectedArgs:  []any{"checkout", "checkout", "checkout", jsonTokenPattern, "checkout", "checkout"},
			expectedTerms: []querybuilder.SearchTerm{{Text: "checkout", Contexts: []telemetrytypes.FieldContext{telemetrytypes.FieldContextResource}}},
		},
		{
			name:          "ScopedToEvent",
			query:         "search('timeout', event)",
			expectedQuery: "WHERE (" + eventSQL + ")",
			expectedArgs:  []any{"timeout", "timeout", "timeout"},
			expectedTerms: []querybuilder.SearchTerm{{Text: "timeout", Contexts: []telemetrytypes.FieldContext{telemetrytypes.FieldContextEvent}}},
		},
		{
			name:          "SlashAndQuote_EscapedForJSONText",
			query:         `search('api/v1 "x"', attribute)`,
			expectedQuery: "WHERE (" + attributeSQL + ")",
			expectedArgs:  attributeArgs(`api/v1 "x"`, `api\/v1 \"x\"`),
			expectedTerms: []querybuilder.SearchTerm{{Text: `api/v1 "x"`, Contexts: []telemetrytypes.FieldContext{telemetrytypes.FieldContextAttribute}}},
		},
		{
			name:          "TwoCalls_ReportBothTerms",
			query:         "search('worldpay', span) OR search('stripe', span)",
			expectedQuery: "WHERE ((" + spanSQL + ") OR (" + spanSQL + "))",
			expectedArgs:  []any{"worldpay", "worldpay", "stripe", "stripe"},
			expectedTerms: []querybuilder.SearchTerm{{Text: "worldpay", Contexts: []telemetrytypes.FieldContext{telemetrytypes.FieldContextSpan}}, {Text: "stripe", Contexts: []telemetrytypes.FieldContext{telemetrytypes.FieldContextSpan}}},
		},
		{
			name:          "BodyScope_Rejected",
			query:         "search('worldpay', body)",
			expectedError: "invalid search scope \"body\" for traces",
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			fl := flaggertest.WithBooleanFlags(t, map[string]bool{flagger.FeatureUseTraceAttributesJSON.String(): true})
			clause, err := querybuilder.PrepareWhereClause(testCase.query, querybuilder.FilterExprVisitorOpts{
				Context:   context.Background(),
				Logger:    instrumentationtest.New().Logger(),
				Storage:   NewStorage(nil),
				Query:     querybuilder.NewQueryInfo(context.Background(), valuer.UUID{}, fl, telemetrytypes.SignalTraces, nil, startNs, endNs),
				FieldKeys: BuildCompleteFieldKeyMap(releaseTime),
			})
			if testCase.expectedError != "" {
				require.Error(t, err)
				messages := []string{err.Error()}
				for _, detail := range errors.AsJSON(err).Errors {
					messages = append(messages, detail.Message)
				}
				assert.Contains(t, strings.Join(messages, " "), testCase.expectedError)
				return
			}
			require.NoError(t, err)
			require.False(t, clause.IsEmpty())

			sql, args := clause.WhereClause.BuildWithFlavor(sqlbuilder.ClickHouse)
			assert.Equal(t, testCase.expectedQuery, sql)
			assert.Equal(t, testCase.expectedArgs, args)
			assert.Equal(t, testCase.expectedTerms, clause.SearchTerms)
			assert.True(t, clause.RequiresCostGuard)
		})
	}
}
