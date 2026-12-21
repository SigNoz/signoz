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

func TestEscapeBunPlaceholders(t *testing.T) {
	testCases := []struct {
		name       string
		expression string
		want       string
	}{
		{name: "Empty", expression: "", want: ""},
		{name: "NoPlaceholder_Unchanged", expression: "rule.created_by", want: "rule.created_by"},
		{name: "DollarOnly_Unchanged", expression: `json_extract(data, '$.a$0')`, want: `json_extract(data, '$.a$0')`},
		{name: "SingleQuestionMark_Escaped", expression: `data ->> 'a?'`, want: `data ->> 'a\?'`},
		{name: "ManyQuestionMarks_AllEscaped", expression: `'?b??'`, want: `'\?b\?\?'`},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			assert.Equal(t, testCase.want, escapeBunPlaceholders(testCase.expression))
		})
	}
}

func TestBuildStringOperation(t *testing.T) {
	column := `json_extract(data, '$.labels."str$0$1?"')`
	escapedColumn := `json_extract(data, '$.labels."str$0$1\?"')`

	testCases := []struct {
		name         string
		query        string
		operation    qbtypesv5.FilterOperator
		expectedSQL  string
		expectedArgs []any
	}{
		{
			name:         "Equal_ColumnKeptLiteral",
			query:        "k = 'eq'",
			operation:    qbtypesv5.FilterOperatorEqual,
			expectedSQL:  escapedColumn + ` = ?`,
			expectedArgs: []any{"eq"},
		},
		{
			name:         "NotEqual_ColumnKeptLiteral",
			query:        "k != 'neq'",
			operation:    qbtypesv5.FilterOperatorNotEqual,
			expectedSQL:  escapedColumn + ` <> ?`,
			expectedArgs: []any{"neq"},
		},
		{
			name:         "Like_ColumnKeptLiteral",
			query:        "k LIKE 'like%'",
			operation:    qbtypesv5.FilterOperatorLike,
			expectedSQL:  escapedColumn + ` LIKE ? ESCAPE '\'`,
			expectedArgs: []any{"like%"},
		},
		{
			name:         "NotLike_ColumnKeptLiteral",
			query:        "k NOT LIKE 'notlike%'",
			operation:    qbtypesv5.FilterOperatorNotLike,
			expectedSQL:  escapedColumn + ` NOT LIKE ? ESCAPE '\'`,
			expectedArgs: []any{"notlike%"},
		},
		{
			name:         "ILike_ColumnKeptLiteral",
			query:        "k ILIKE 'ILike%'",
			operation:    qbtypesv5.FilterOperatorILike,
			expectedSQL:  `lower(` + escapedColumn + `) LIKE LOWER(?) ESCAPE '\'`,
			expectedArgs: []any{"ILike%"},
		},
		{
			name:         "NotILike_ColumnKeptLiteral",
			query:        "k NOT ILIKE 'NotILike%'",
			operation:    qbtypesv5.FilterOperatorNotILike,
			expectedSQL:  `lower(` + escapedColumn + `) NOT LIKE LOWER(?) ESCAPE '\'`,
			expectedArgs: []any{"NotILike%"},
		},
		{
			name:         "Contains_ColumnKeptLiteral_ValueWildcardsEscaped",
			query:        "k CONTAINS 'con_50%'",
			operation:    qbtypesv5.FilterOperatorContains,
			expectedSQL:  escapedColumn + ` LIKE ? ESCAPE '\'`,
			expectedArgs: []any{`%con\_50\%%`},
		},
		{
			name:         "NotContains_ColumnKeptLiteral",
			query:        "k NOT CONTAINS 'notcon'",
			operation:    qbtypesv5.FilterOperatorNotContains,
			expectedSQL:  escapedColumn + ` NOT LIKE ? ESCAPE '\'`,
			expectedArgs: []any{"%notcon%"},
		},
		{
			name:         "In_ColumnKeptLiteral",
			query:        "k IN ['in1', 'in2']",
			operation:    qbtypesv5.FilterOperatorIn,
			expectedSQL:  escapedColumn + ` IN (?, ?)`,
			expectedArgs: []any{"in1", "in2"},
		},
		{
			name:         "NotIn_ColumnKeptLiteral",
			query:        "k NOT IN ['out1', 'out2']",
			operation:    qbtypesv5.FilterOperatorNotIn,
			expectedSQL:  escapedColumn + ` NOT IN (?, ?)`,
			expectedArgs: []any{"out1", "out2"},
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			v := newTestVisitor(t)
			condition := v.BuildStringOperation(v.Sb, parseComparison(t, testCase.query), testCase.operation, column, "k")
			require.Empty(t, v.errors)

			sql, args := v.Sb.Args.CompileWithFlavor(condition, bunPlaceholderFlavor)
			assert.Equal(t, testCase.expectedSQL, sql)
			assert.Equal(t, testCase.expectedArgs, args)
		})
	}
}

func TestBuildExistsComparison(t *testing.T) {
	column := `json_extract(data, '$.labels."ex$1?"')`
	escapedColumn := `json_extract(data, '$.labels."ex$1\?"')`

	testCases := []struct {
		name                     string
		operation                qbtypesv5.FilterOperator
		expectedSQL              string
		expectedErrShouldContain string
	}{
		{
			name:        "Exists_IsNotNull_ColumnKeptLiteral",
			operation:   qbtypesv5.FilterOperatorExists,
			expectedSQL: escapedColumn + ` IS NOT NULL`,
		},
		{
			name:        "NotExists_IsNull_ColumnKeptLiteral",
			operation:   qbtypesv5.FilterOperatorNotExists,
			expectedSQL: escapedColumn + ` IS NULL`,
		},
		{
			name:                     "Equal_Rejected",
			operation:                qbtypesv5.FilterOperatorEqual,
			expectedErrShouldContain: "operator = is not implemented for existence check",
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			v := newTestVisitor(t)
			condition := v.BuildExistsComparison(v.Sb, testCase.operation, column)

			if testCase.expectedErrShouldContain != "" {
				assert.Empty(t, condition)
				require.Len(t, v.errors, 1)
				assert.Contains(t, v.errors[0], testCase.expectedErrShouldContain)
				return
			}

			require.Empty(t, v.errors)
			sql, args := v.Sb.Args.CompileWithFlavor(condition, bunPlaceholderFlavor)
			assert.Equal(t, testCase.expectedSQL, sql)
			assert.Empty(t, args)
		})
	}
}

func TestBuildTimestampComparison(t *testing.T) {
	column := `json_extract(data, '$.labels."ts${0}?"')`
	escapedColumn := `json_extract(data, '$.labels."ts${0}\?"')`

	from := time.Date(2026, 1, 2, 15, 4, 5, 0, time.UTC)
	to := time.Date(2026, 3, 1, 0, 0, 0, 0, time.UTC)

	testCases := []struct {
		name         string
		query        string
		operation    qbtypesv5.FilterOperator
		expectedSQL  string
		expectedArgs []time.Time
	}{
		{
			name:         "GreaterThanOrEq_ColumnKeptLiteral",
			query:        "k >= '2026-01-02T15:04:05Z'",
			operation:    qbtypesv5.FilterOperatorGreaterThanOrEq,
			expectedSQL:  escapedColumn + ` >= ?`,
			expectedArgs: []time.Time{from},
		},
		{
			name:         "Between_ColumnKeptLiteral",
			query:        "k BETWEEN '2026-01-02T15:04:05Z' AND '2026-03-01T00:00:00Z'",
			operation:    qbtypesv5.FilterOperatorBetween,
			expectedSQL:  escapedColumn + ` BETWEEN ? AND ?`,
			expectedArgs: []time.Time{from, to},
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			v := newTestVisitor(t)
			condition := v.BuildTimestampComparison(parseComparison(t, testCase.query), testCase.operation, column)
			require.Empty(t, v.errors)

			sql, args := v.Sb.Args.CompileWithFlavor(condition, bunPlaceholderFlavor)
			assert.Equal(t, testCase.expectedSQL, sql)
			require.Len(t, args, len(testCase.expectedArgs))
			for i, want := range testCase.expectedArgs {
				got, ok := args[i].(time.Time)
				require.True(t, ok, "arg[%d]: want time.Time, got %T", i, args[i])
				assert.True(t, want.Equal(got), "arg[%d]: want %s, got %s", i, want, got)
			}
		})
	}
}

func TestBuildBoolComparison(t *testing.T) {
	column := `json_extract(data, '$.labels."flag$0?"')`
	escapedColumn := `json_extract(data, '$.labels."flag$0\?"')`

	testCases := []struct {
		name         string
		query        string
		operation    qbtypesv5.FilterOperator
		expectedSQL  string
		expectedArgs []any
	}{
		{
			name:         "Equal_ColumnKeptLiteral",
			query:        "k = true",
			operation:    qbtypesv5.FilterOperatorEqual,
			expectedSQL:  escapedColumn + ` = ?`,
			expectedArgs: []any{true},
		},
		{
			name:         "NotEqual_ColumnKeptLiteral",
			query:        "k != false",
			operation:    qbtypesv5.FilterOperatorNotEqual,
			expectedSQL:  escapedColumn + ` <> ?`,
			expectedArgs: []any{false},
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			v := newTestVisitor(t)
			condition := v.BuildBoolComparison(parseComparison(t, testCase.query), testCase.operation, column)
			require.Empty(t, v.errors)

			sql, args := v.Sb.Args.CompileWithFlavor(condition, bunPlaceholderFlavor)
			assert.Equal(t, testCase.expectedSQL, sql)
			assert.Equal(t, testCase.expectedArgs, args)
		})
	}
}

func TestBuildFreeTextContains(t *testing.T) {
	column := `json_extract(data, '$.labels."desc$$?"')`
	escapedColumn := `json_extract(data, '$.labels."desc$$\?"')`

	testCases := []struct {
		name         string
		value        string
		expectedSQL  string
		expectedArgs []any
	}{
		{
			name:         "PlainValue_ColumnKeptLiteral",
			value:        "payment",
			expectedSQL:  `lower(COALESCE(` + escapedColumn + `, '')) LIKE LOWER(?) ESCAPE '\'`,
			expectedArgs: []any{"%payment%"},
		},
		{
			name:         "PlaceholderLikeValue_BoundAsArg",
			value:        "$0?_",
			expectedSQL:  `lower(COALESCE(` + escapedColumn + `, '')) LIKE LOWER(?) ESCAPE '\'`,
			expectedArgs: []any{`%$0?\_%`},
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			v := newTestVisitor(t)
			condition := v.BuildFreeTextContains(v.Sb, column, testCase.value)
			require.Empty(t, v.errors)

			sql, args := v.Sb.Args.CompileWithFlavor(condition, bunPlaceholderFlavor)
			assert.Equal(t, testCase.expectedSQL, sql)
			assert.Equal(t, testCase.expectedArgs, args)
		})
	}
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
			name:     "Exists_NoArgs_QuestionMarkUnescaped",
			provider: "sqlite",
			build: func(_ *testing.T, v *Visitor) string {
				return v.BuildExistsComparison(v.Sb, qbtypesv5.FilterOperatorExists, sqliteColumn)
			},
			expectedSQL: `SELECT "id" FROM rule WHERE (json_extract(data, '$.labels."bun$0$1?"') IS NOT NULL)`,
		},
		{
			name:     "NotExists_NoArgs_QuestionMarkUnescaped",
			provider: "sqlite",
			build: func(_ *testing.T, v *Visitor) string {
				return v.BuildExistsComparison(v.Sb, qbtypesv5.FilterOperatorNotExists, sqliteColumn)
			},
			expectedSQL: `SELECT "id" FROM rule WHERE (json_extract(data, '$.labels."bun$0$1?"') IS NULL)`,
		},
		{
			name:     "Equal_WithArg_QuestionMarkUnescaped_ArgBound",
			provider: "sqlite",
			build: func(t *testing.T, v *Visitor) string {
				return v.BuildStringOperation(v.Sb, parseComparison(t, "k = 'infra'"), qbtypesv5.FilterOperatorEqual, sqliteColumn, "k")
			},
			expectedSQL: `SELECT "id" FROM rule WHERE (json_extract(data, '$.labels."bun$0$1?"') = 'infra')`,
		},
		{
			name:     "Like_WithArg_DollarOneAndQuestionMarkUnescaped_ArgBound",
			provider: "sqlite",
			build: func(t *testing.T, v *Visitor) string {
				return v.BuildStringOperation(v.Sb, parseComparison(t, "k LIKE 'MARKER'"), qbtypesv5.FilterOperatorLike, sqliteColumn, "k")
			},
			expectedSQL: `SELECT "id" FROM rule WHERE (json_extract(data, '$.labels."bun$0$1?"') LIKE 'MARKER' ESCAPE '\')`,
		},
		{
			name:     "Contains_WithArg_QuestionMarkUnescaped_ArgBound",
			provider: "sqlite",
			build: func(t *testing.T, v *Visitor) string {
				return v.BuildStringOperation(v.Sb, parseComparison(t, "k CONTAINS 'pay'"), qbtypesv5.FilterOperatorContains, sqliteColumn, "k")
			},
			expectedSQL: `SELECT "id" FROM rule WHERE (json_extract(data, '$.labels."bun$0$1?"') LIKE '%pay%' ESCAPE '\')`,
		},
		{
			name:     "FreeText_WithArg_QuestionMarkUnescaped_ArgBound",
			provider: "sqlite",
			build: func(_ *testing.T, v *Visitor) string {
				return v.BuildFreeTextContains(v.Sb, sqliteColumn, "latency")
			},
			expectedSQL: `SELECT "id" FROM rule WHERE (lower(COALESCE(json_extract(data, '$.labels."bun$0$1?"'), '')) LIKE LOWER('%latency%') ESCAPE '\')`,
		},
		{
			name:     "Postgres_Like_WithArg_DollarOneAndQuestionMarkUnescaped_ArgBound",
			provider: "postgres",
			build: func(t *testing.T, v *Visitor) string {
				return v.BuildStringOperation(v.Sb, parseComparison(t, "k LIKE 'MARKER'"), qbtypesv5.FilterOperatorLike, postgresColumn, "k")
			},
			expectedSQL: `SELECT "id" FROM rule WHERE ("rule"."data"::jsonb->'labels'->>'bun$0$1?' LIKE 'MARKER' ESCAPE '\')`,
		},
		{
			name:     "Postgres_ExistsAfterEqual_DollarOneAndQuestionMarkUnescaped_ArgBound",
			provider: "postgres",
			build: func(t *testing.T, v *Visitor) string {
				eq := v.BuildStringOperation(v.Sb, parseComparison(t, "k = 'MARKER'"), qbtypesv5.FilterOperatorEqual, "rule.created_by", "k")
				ex := v.BuildExistsComparison(v.Sb, qbtypesv5.FilterOperatorExists, postgresColumn)
				return v.Sb.And(eq, ex)
			},
			expectedSQL: `SELECT "id" FROM rule WHERE ((rule.created_by = 'MARKER' AND "rule"."data"::jsonb->'labels'->>'bun$0$1?' IS NOT NULL))`,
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

func newTestVisitor(t *testing.T) *Visitor {
	t.Helper()
	provider := sqlstoretest.New(sqlstore.Config{Provider: "sqlite"}, sqlmock.QueryMatcherEqual)
	return &Visitor{Sb: sqlbuilder.NewSelectBuilder(), Formatter: provider.Formatter()}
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
