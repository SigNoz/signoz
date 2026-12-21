package sqlcompiler

import (
	"testing"
	"time"

	"github.com/DATA-DOG/go-sqlmock"
	sqlbuilder "github.com/huandu/go-sqlbuilder"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/SigNoz/signoz/pkg/parser/filterquery"
	grammar "github.com/SigNoz/signoz/pkg/parser/filterquery/grammar"
	"github.com/SigNoz/signoz/pkg/sqlstore"
	"github.com/SigNoz/signoz/pkg/sqlstore/sqlstoretest"
	qbtypesv5 "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
)

func TestEndsWithDanglingEscape(t *testing.T) {
	testCases := []struct {
		value string
		want  bool
	}{
		{value: "", want: false},
		{value: `\`, want: true},
		{value: `\\`, want: false},
		{value: `\\\`, want: true},
		{value: `abc`, want: false},
		{value: `abc\`, want: true},
		{value: `abc\\`, want: false},
		{value: `a\b\\`, want: false},
	}

	for _, tc := range testCases {
		t.Run(tc.value, func(t *testing.T) {
			assert.Equal(t, tc.want, endsWithDanglingEscape(tc.value))
		})
	}
}

func TestColumnExpressionsStayLiteral(t *testing.T) {
	column := `json_extract(data, '$.labels."k$0$1${0}?"')`
	escapedColumn := `json_extract(data, '$.labels."k$0$1${0}\?"')`
	ts := time.Date(2026, 1, 2, 15, 4, 5, 0, time.UTC)

	testCases := []struct {
		name         string
		build        func(t *testing.T, v *Visitor) string
		expectedSQL  string
		expectedArgs []any
	}{
		{
			name: "StringEqual",
			build: func(t *testing.T, v *Visitor) string {
				return v.BuildStringOperation(v.Sb, parseComparison(t, "k = 'eq'"), qbtypesv5.FilterOperatorEqual, column, "k")
			},
			expectedSQL:  escapedColumn + ` = ?`,
			expectedArgs: []any{"eq"},
		},
		{
			name: "StringLike",
			build: func(t *testing.T, v *Visitor) string {
				return v.BuildStringOperation(v.Sb, parseComparison(t, "k LIKE 'like%'"), qbtypesv5.FilterOperatorLike, column, "k")
			},
			expectedSQL:  escapedColumn + ` LIKE ? ESCAPE '\'`,
			expectedArgs: []any{"like%"},
		},
		{
			name: "StringILike",
			build: func(t *testing.T, v *Visitor) string {
				return v.BuildStringOperation(v.Sb, parseComparison(t, "k ILIKE 'ILike%'"), qbtypesv5.FilterOperatorILike, column, "k")
			},
			expectedSQL:  `lower(` + escapedColumn + `) LIKE LOWER(?) ESCAPE '\'`,
			expectedArgs: []any{"ILike%"},
		},
		{
			name: "StringContains",
			build: func(t *testing.T, v *Visitor) string {
				return v.BuildStringOperation(v.Sb, parseComparison(t, "k CONTAINS 'con_50%'"), qbtypesv5.FilterOperatorContains, column, "k")
			},
			expectedSQL:  escapedColumn + ` LIKE ? ESCAPE '\'`,
			expectedArgs: []any{`%con\_50\%%`},
		},
		{
			name: "StringIn",
			build: func(t *testing.T, v *Visitor) string {
				return v.BuildStringOperation(v.Sb, parseComparison(t, "k IN ['a', 'b']"), qbtypesv5.FilterOperatorIn, column, "k")
			},
			expectedSQL:  escapedColumn + ` IN (?, ?)`,
			expectedArgs: []any{"a", "b"},
		},
		{
			name: "Exists",
			build: func(_ *testing.T, v *Visitor) string {
				return v.BuildExistsComparison(v.Sb, qbtypesv5.FilterOperatorExists, column)
			},
			expectedSQL: escapedColumn + ` IS NOT NULL`,
		},
		{
			name: "NotExists",
			build: func(_ *testing.T, v *Visitor) string {
				return v.BuildExistsComparison(v.Sb, qbtypesv5.FilterOperatorNotExists, column)
			},
			expectedSQL: escapedColumn + ` IS NULL`,
		},
		{
			name: "TimestampGreaterThanOrEq",
			build: func(t *testing.T, v *Visitor) string {
				return v.BuildTimestampComparison(parseComparison(t, "k >= '2026-01-02T15:04:05Z'"), qbtypesv5.FilterOperatorGreaterThanOrEq, column)
			},
			expectedSQL:  escapedColumn + ` >= ?`,
			expectedArgs: []any{ts},
		},
		{
			name: "BoolEqual",
			build: func(t *testing.T, v *Visitor) string {
				return v.BuildBoolComparison(parseComparison(t, "k = true"), qbtypesv5.FilterOperatorEqual, column)
			},
			expectedSQL:  escapedColumn + ` = ?`,
			expectedArgs: []any{true},
		},
		{
			name: "FreeTextContains",
			build: func(_ *testing.T, v *Visitor) string {
				return v.BuildFreeTextContains(v.Sb, column, "$1?_")
			},
			expectedSQL:  `lower(COALESCE(` + escapedColumn + `, '')) LIKE LOWER(?) ESCAPE '\'`,
			expectedArgs: []any{`%$1?\_%`},
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			provider := sqlstoretest.New(sqlstore.Config{Provider: "sqlite"}, sqlmock.QueryMatcherEqual)
			v := &Visitor{Sb: sqlbuilder.NewSelectBuilder(), Formatter: provider.Formatter()}
			condition := testCase.build(t, v)
			require.Empty(t, v.errors)

			sql, args := v.Sb.Args.CompileWithFlavor(condition, bunPlaceholderFlavor)
			assert.Equal(t, testCase.expectedSQL, sql)
			require.Len(t, args, len(testCase.expectedArgs))
			for i, want := range testCase.expectedArgs {
				if wantTime, ok := want.(time.Time); ok {
					gotTime, ok := args[i].(time.Time)
					require.True(t, ok)
					assert.True(t, wantTime.Equal(gotTime))
					continue
				}
				assert.Equal(t, want, args[i])
			}
		})
	}
}

func TestBuildExistsComparison_RejectsUnsupportedOperator(t *testing.T) {
	provider := sqlstoretest.New(sqlstore.Config{Provider: "sqlite"}, sqlmock.QueryMatcherEqual)
	v := &Visitor{Sb: sqlbuilder.NewSelectBuilder(), Formatter: provider.Formatter()}

	condition := v.BuildExistsComparison(v.Sb, qbtypesv5.FilterOperatorEqual, "rule.created_by")
	assert.Empty(t, condition)
	require.Len(t, v.errors, 1)
	assert.Contains(t, v.errors[0], "operator = is not implemented for existence check")
}

func TestCompiledPredicateRendersThroughBun(t *testing.T) {
	sqliteColumn := `json_extract(data, '$.labels."bun$0$1?"')`
	postgresColumn := `"rule"."data"::jsonb->'labels'->>'bun$0$1?'`

	testCases := []struct {
		name        string
		provider    string
		build       func(t *testing.T, v *Visitor) string
		expectedSQL string
	}{
		{
			name:     "SQLite_Exists_QuestionMarkUnescaped",
			provider: "sqlite",
			build: func(_ *testing.T, v *Visitor) string {
				return v.BuildExistsComparison(v.Sb, qbtypesv5.FilterOperatorExists, sqliteColumn)
			},
			expectedSQL: `SELECT "id" FROM rule WHERE (json_extract(data, '$.labels."bun$0$1?"') IS NOT NULL)`,
		},
		{
			name:     "SQLite_Like_DollarOneAndQuestionMarkKeptLiteral",
			provider: "sqlite",
			build: func(t *testing.T, v *Visitor) string {
				return v.BuildStringOperation(v.Sb, parseComparison(t, "k LIKE 'MARKER'"), qbtypesv5.FilterOperatorLike, sqliteColumn, "k")
			},
			expectedSQL: `SELECT "id" FROM rule WHERE (json_extract(data, '$.labels."bun$0$1?"') LIKE 'MARKER' ESCAPE '\')`,
		},
		{
			name:     "SQLite_FreeText_DollarOneAndQuestionMarkKeptLiteral",
			provider: "sqlite",
			build: func(_ *testing.T, v *Visitor) string {
				return v.BuildFreeTextContains(v.Sb, sqliteColumn, "latency")
			},
			expectedSQL: `SELECT "id" FROM rule WHERE (lower(COALESCE(json_extract(data, '$.labels."bun$0$1?"'), '')) LIKE LOWER('%latency%') ESCAPE '\')`,
		},
		{
			name:     "Postgres_Like_DollarOneAndQuestionMarkKeptLiteral",
			provider: "postgres",
			build: func(t *testing.T, v *Visitor) string {
				return v.BuildStringOperation(v.Sb, parseComparison(t, "k LIKE 'MARKER'"), qbtypesv5.FilterOperatorLike, postgresColumn, "k")
			},
			expectedSQL: `SELECT "id" FROM rule WHERE ("rule"."data"::jsonb->'labels'->>'bun$0$1?' LIKE 'MARKER' ESCAPE '\')`,
		},
		{
			name:     "Postgres_ExistsAfterEqual_DollarOneAndQuestionMarkKeptLiteral",
			provider: "postgres",
			build: func(t *testing.T, v *Visitor) string {
				eq := v.BuildStringOperation(v.Sb, parseComparison(t, "k = 'MARKER'"), qbtypesv5.FilterOperatorEqual, "rule.created_by", "k")
				ex := v.BuildExistsComparison(v.Sb, qbtypesv5.FilterOperatorExists, postgresColumn)
				return v.Sb.And(eq, ex)
			},
			expectedSQL: `SELECT "id" FROM rule WHERE ((rule.created_by = 'MARKER' AND "rule"."data"::jsonb->'labels'->>'bun$0$1?' IS NOT NULL))`,
		},
		{
			name:     "SQLite_Equal_QuoteBreakoutValue_RenderedAsQuotedLiteral",
			provider: "sqlite",
			build: func(t *testing.T, v *Visitor) string {
				return v.BuildStringOperation(v.Sb, parseComparison(t, `k = 'x\' OR \'1\'=\'1'`), qbtypesv5.FilterOperatorEqual, sqliteColumn, "k")
			},
			expectedSQL: `SELECT "id" FROM rule WHERE (json_extract(data, '$.labels."bun$0$1?"') = 'x'' OR ''1''=''1')`,
		},
		{
			name:     "SQLite_Like_PlaceholderValue_RenderedAsLiteral",
			provider: "sqlite",
			build: func(t *testing.T, v *Visitor) string {
				return v.BuildStringOperation(v.Sb, parseComparison(t, "k LIKE '?$0'"), qbtypesv5.FilterOperatorLike, sqliteColumn, "k")
			},
			expectedSQL: `SELECT "id" FROM rule WHERE (json_extract(data, '$.labels."bun$0$1?"') LIKE '?$0' ESCAPE '\')`,
		},
		{
			name:     "SQLite_FreeText_CommentBreakoutValue_RenderedAsLiteral",
			provider: "sqlite",
			build: func(_ *testing.T, v *Visitor) string {
				return v.BuildFreeTextContains(v.Sb, sqliteColumn, "' OR 1=1 --")
			},
			expectedSQL: `SELECT "id" FROM rule WHERE (lower(COALESCE(json_extract(data, '$.labels."bun$0$1?"'), '')) LIKE LOWER('%'' OR 1=1 --%') ESCAPE '\')`,
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			provider := sqlstoretest.New(sqlstore.Config{Provider: testCase.provider}, sqlmock.QueryMatcherEqual)
			v := &Visitor{Sb: sqlbuilder.NewSelectBuilder(), Formatter: provider.Formatter()}
			condition := testCase.build(t, v)
			require.Empty(t, v.errors)

			sql, args := v.Sb.Args.CompileWithFlavor(condition, bunPlaceholderFlavor)
			rendered := provider.BunDB().NewSelect().TableExpr("rule").Column("id").Where(sql, args...).String()
			assert.Equal(t, testCase.expectedSQL, rendered)
		})
	}
}

func parseComparison(t *testing.T, query string) *grammar.ComparisonContext {
	t.Helper()
	tree, _, collector := filterquery.Parse(query)
	require.Empty(t, collector.Errors)

	queryContext, ok := tree.(*grammar.QueryContext)
	require.True(t, ok)
	comparison, ok := queryContext.Expression().OrExpression().AllAndExpression()[0].AllUnaryExpression()[0].Primary().Comparison().(*grammar.ComparisonContext)
	require.True(t, ok)
	return comparison
}
