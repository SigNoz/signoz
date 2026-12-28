package querybuilder

import (
	"context"
	"fmt"
	"log/slog"
	"slices"
	"strconv"
	"strings"

	"github.com/SigNoz/signoz/pkg/errors"
	grammar "github.com/SigNoz/signoz/pkg/parser/filterquery/grammar"
	"github.com/SigNoz/signoz/pkg/semconv"
	qbtypes "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/antlr4-go/antlr/v4"

	sqlbuilder "github.com/huandu/go-sqlbuilder"
)

var searchTroubleshootingGuideURL = "https://signoz.io/docs/userguide/search-troubleshooting/"

const stringMatchingOperatorDocURL = "https://signoz.io/docs/userguide/operators-reference/#string-matching-operators"

// filterExpressionVisitor implements the FilterQueryVisitor interface
// to convert the parsed filter expressions into ClickHouse WHERE clause.
type filterExpressionVisitor struct {
	context            context.Context
	query              qbtypes.QueryInfo
	storage            qbtypes.Storage
	warnings           []string
	mainWarnURL        string
	fieldKeys          map[string][]*telemetrytypes.TelemetryFieldKey
	errors             []string
	mainErrorURL       string
	builder            *sqlbuilder.SelectBuilder
	fullTextColumn     *telemetrytypes.TelemetryFieldKey
	skipResourceFilter bool
	skipFullTextFilter bool
	variables          map[string]qbtypes.VariableItem

	keysWithWarnings map[string]bool

	requiresCostGuard bool
	searchTerms       []SearchTerm
	// NOTs enclosing the node being visited
	negations int
}

type FilterExprVisitorOpts struct {
	Context context.Context
	// Query is the request's context with the query-path flags evaluated
	// one time. Storage answers the signal's part of every term.
	Query              qbtypes.QueryInfo
	Storage            qbtypes.Storage
	Logger             *slog.Logger
	FieldKeys          map[string][]*telemetrytypes.TelemetryFieldKey
	Builder            *sqlbuilder.SelectBuilder
	FullTextColumn     *telemetrytypes.TelemetryFieldKey
	SkipResourceFilter bool
	SkipFullTextFilter bool
	Variables          map[string]qbtypes.VariableItem
}

// newFilterExpressionVisitor creates a new filterExpressionVisitor.
func newFilterExpressionVisitor(opts FilterExprVisitorOpts) *filterExpressionVisitor {
	return &filterExpressionVisitor{
		context:            opts.Context,
		query:              opts.Query,
		storage:            opts.Storage,
		fieldKeys:          opts.FieldKeys,
		builder:            opts.Builder,
		fullTextColumn:     opts.FullTextColumn,
		skipResourceFilter: opts.SkipResourceFilter,
		skipFullTextFilter: opts.SkipFullTextFilter,
		variables:          opts.Variables,
		keysWithWarnings:   make(map[string]bool),
	}
}

type PreparedWhereClause struct {
	WhereClause *sqlbuilder.WhereClause
	// Expr is the bare predicate ($n markers bound to opts.Builder), embeddable
	// outside a WHERE clause (e.g. inside countIf).
	Expr              string
	Warnings          []string
	WarningsDocURL    string
	RequiresCostGuard bool
	// SearchTerms holds every search() call, in the order they appear.
	SearchTerms []SearchTerm
}

// SearchTerm is the text of a search() call and the contexts it names; none means every part.
type SearchTerm struct {
	Text     string
	Contexts []telemetrytypes.FieldContext
}

func (p PreparedWhereClause) IsEmpty() bool {
	return p.WhereClause == nil
}

// PrepareWhereClause generates a ClickHouse compatible WHERE clause from the filter query.
func PrepareWhereClause(query string, opts FilterExprVisitorOpts) (PreparedWhereClause, error) {

	tree, tokens, err := parseSearchExpression(query)
	if err != nil {
		return PreparedWhereClause{}, err
	}
	if opts.Builder == nil {
		sb := sqlbuilder.NewSelectBuilder()
		opts.Builder = sb
	}

	// override skipResourceFilter if the expression contains OR
	for _, tok := range tokens.GetAllTokens() {
		if tok.GetTokenType() == grammar.FilterQueryParserOR {
			opts.SkipResourceFilter = false
			break
		}
	}
	tokens.Reset()

	visitor := newFilterExpressionVisitor(opts)

	// Visit the parse tree with our ClickHouse visitor
	cond := visitor.Visit(tree).(string)

	if len(visitor.errors) > 0 {
		// combine all errors into a single error
		combinedErrors := errors.Newf(
			errors.TypeInvalidInput,
			errors.CodeInvalidInput,
			"Found %d errors while parsing the search expression.",
			len(visitor.errors),
		)
		url := visitor.mainErrorURL
		if url == "" {
			url = searchTroubleshootingGuideURL
		}
		return PreparedWhereClause{}, combinedErrors.WithAdditional(visitor.errors...).WithUrl(url)
	}

	// Return empty where clause so callers can skip the WHERE clause
	if cond == "" || cond == SkipConditionLiteral {
		return PreparedWhereClause{WhereClause: nil, Warnings: visitor.warnings, WarningsDocURL: visitor.mainWarnURL, RequiresCostGuard: visitor.requiresCostGuard, SearchTerms: visitor.searchTerms}, nil
	}

	whereClause := sqlbuilder.NewWhereClause().AddWhereExpr(visitor.builder.Args, cond)

	return PreparedWhereClause{WhereClause: whereClause, Expr: cond, Warnings: visitor.warnings, WarningsDocURL: visitor.mainWarnURL, RequiresCostGuard: visitor.requiresCostGuard, SearchTerms: visitor.searchTerms}, nil
}

func parseSearchExpression(query string) (grammar.IQueryContext, *antlr.CommonTokenStream, error) {
	// Setup the ANTLR parsing pipeline
	input := antlr.NewInputStream(query)
	lexer := grammar.NewFilterQueryLexer(input)

	// Set up error handling
	lexerErrorListener := NewErrorListener()
	lexer.RemoveErrorListeners()
	lexer.AddErrorListener(lexerErrorListener)

	tokens := antlr.NewCommonTokenStream(lexer, 0)
	parserErrorListener := NewErrorListener()
	parser := grammar.NewFilterQueryParser(tokens)
	parser.RemoveErrorListeners()
	parser.AddErrorListener(parserErrorListener)

	// Parse the query
	tree := parser.Query()

	// Handle syntax errors
	if len(parserErrorListener.SyntaxErrors) > 0 {
		combinedErrors := errors.Newf(
			errors.TypeInvalidInput,
			errors.CodeInvalidInput,
			"Found %d syntax errors while parsing the search expression.",
			len(parserErrorListener.SyntaxErrors),
		)
		additionals := make([]string, 0, len(parserErrorListener.SyntaxErrors))
		for _, err := range parserErrorListener.SyntaxErrors {
			if err.Error() != "" {
				additionals = append(additionals, err.Error())
			}
		}

		return nil, nil, combinedErrors.WithAdditional(additionals...).WithUrl(searchTroubleshootingGuideURL)
	}

	return tree, tokens, nil
}

// Visit dispatches to the specific visit method based on node type.
func (v *filterExpressionVisitor) Visit(tree antlr.ParseTree) any {
	// Handle nil nodes to prevent panic
	if tree == nil {
		return SkipConditionLiteral
	}

	switch t := tree.(type) {
	case *grammar.QueryContext:
		return v.VisitQuery(t)
	case *grammar.ExpressionContext:
		return v.VisitExpression(t)
	case *grammar.OrExpressionContext:
		return v.VisitOrExpression(t)
	case *grammar.AndExpressionContext:
		return v.VisitAndExpression(t)
	case *grammar.UnaryExpressionContext:
		return v.VisitUnaryExpression(t)
	case *grammar.PrimaryContext:
		return v.VisitPrimary(t)
	case *grammar.ComparisonContext:
		return v.VisitComparison(t)
	case *grammar.InClauseContext:
		return v.VisitInClause(t)
	case *grammar.NotInClauseContext:
		return v.VisitNotInClause(t)
	case *grammar.ValueListContext:
		return v.VisitValueList(t)
	case *grammar.FullTextContext:
		return v.VisitFullText(t)
	case *grammar.SearchCallContext:
		return v.VisitSearchCall(t)
	case *grammar.PatternCallContext:
		return v.VisitPatternCall(t)
	case *grammar.FunctionCallContext:
		return v.VisitFunctionCall(t)
	case *grammar.FunctionParamListContext:
		return v.VisitFunctionParamList(t)
	case *grammar.FunctionParamContext:
		return v.VisitFunctionParam(t)
	case *grammar.ArrayContext:
		return v.VisitArray(t)
	case *grammar.ValueContext:
		return v.VisitValue(t)
	case *grammar.KeyContext:
		return v.VisitKey(t)
	default:
		return ErrorConditionLiteral
	}
}

func (v *filterExpressionVisitor) VisitQuery(ctx *grammar.QueryContext) any {

	return v.Visit(ctx.Expression())
}

// VisitExpression passes through to the orExpression.
func (v *filterExpressionVisitor) VisitExpression(ctx *grammar.ExpressionContext) any {
	return v.Visit(ctx.OrExpression())
}

// VisitOrExpression handles OR expressions.
func (v *filterExpressionVisitor) VisitOrExpression(ctx *grammar.OrExpressionContext) any {
	andExpressions := ctx.AllAndExpression()

	andExpressionConditions := make([]string, 0, len(andExpressions))
	for _, expr := range andExpressions {
		if condExpr, ok := v.Visit(expr).(string); ok && condExpr != "" {
			// In an OR, a single unevaluable branch makes the entire expression unevaluable,
			// so short-circuit immediately.
			if slices.Contains(SkippableConditionLiterals, condExpr) {
				return condExpr
			}
			andExpressionConditions = append(andExpressionConditions, condExpr)
		}
	}

	if len(andExpressionConditions) == 0 {
		return SkipConditionLiteral
	}

	if len(andExpressionConditions) == 1 {
		return andExpressionConditions[0]
	}

	return v.builder.Or(andExpressionConditions...)
}

// VisitAndExpression handles AND expressions.
func (v *filterExpressionVisitor) VisitAndExpression(ctx *grammar.AndExpressionContext) any {
	unaryExpressions := ctx.AllUnaryExpression()

	unaryExpressionConditions := make([]string, 0, len(unaryExpressions))
	for _, expr := range unaryExpressions {
		if condExpr, ok := v.Visit(expr).(string); ok && condExpr != "" {
			// filter out skippable no-op conditions (e.g. non-resource attributes in resource filter)
			// to avoid producing compound expressions like "(SkipConditionLiteral AND SkipConditionLiteral)"
			if slices.Contains(SkippableConditionLiterals, condExpr) {
				continue
			}
			unaryExpressionConditions = append(unaryExpressionConditions, condExpr)
		}
	}

	// If there are no conditions, return SkipConditionLiteral
	if len(unaryExpressionConditions) == 0 {
		return SkipConditionLiteral
	}

	if len(unaryExpressionConditions) == 1 {
		return unaryExpressionConditions[0]
	}

	return v.builder.And(unaryExpressionConditions...)
}

// VisitUnaryExpression handles NOT expressions.
func (v *filterExpressionVisitor) VisitUnaryExpression(ctx *grammar.UnaryExpressionContext) any {
	if ctx.NOT() != nil {
		v.negations++
	}
	result := v.Visit(ctx.Primary()).(string)

	// Check if this is a NOT expression
	if ctx.NOT() != nil {
		v.negations--
		// NOT (skippable) -> propagate the skippable literal unchanged
		if slices.Contains(SkippableConditionLiterals, result) {
			return result
		}
		return fmt.Sprintf("NOT (%s)", result)
	}

	return result
}

// VisitPrimary handles grouped expressions, comparisons, function calls, and full-text search.
func (v *filterExpressionVisitor) VisitPrimary(ctx *grammar.PrimaryContext) any {
	if ctx.OrExpression() != nil {
		// This is a parenthesized expression
		if condExpr, ok := v.Visit(ctx.OrExpression()).(string); ok {
			// Don't wrap skippable literals in parentheses — pass them through as-is
			if slices.Contains(SkippableConditionLiterals, condExpr) {
				return condExpr
			}
			return fmt.Sprintf("(%s)", condExpr)
		}
		return ErrorConditionLiteral
	} else if ctx.Comparison() != nil {
		return v.Visit(ctx.Comparison())
	} else if ctx.FunctionCall() != nil {
		return v.Visit(ctx.FunctionCall())
	} else if ctx.SearchCall() != nil {
		return v.Visit(ctx.SearchCall())
	} else if ctx.PatternCall() != nil {
		return v.Visit(ctx.PatternCall())
	} else if ctx.FullText() != nil {
		return v.Visit(ctx.FullText())
	}

	// Handle standalone key/value as a full text search term
	if ctx.GetChildCount() == 1 {
		if v.skipFullTextFilter {
			return SkipConditionLiteral
		}

		if v.fullTextColumn == nil {
			v.errors = append(v.errors, "full text search is not supported")
			return ErrorConditionLiteral
		}
		child := ctx.GetChild(0)
		var searchText string
		if keyCtx, ok := child.(*grammar.KeyContext); ok {
			// create a full text search condition on the body field
			searchText = keyCtx.GetText()
		} else if valCtx, ok := child.(*grammar.ValueContext); ok {
			if valCtx.QUOTED_TEXT() != nil {
				searchText = trimQuotes(valCtx.QUOTED_TEXT().GetText())
			} else if valCtx.NUMBER() != nil {
				searchText = valCtx.NUMBER().GetText()
			} else if valCtx.BOOL() != nil {
				searchText = valCtx.BOOL().GetText()
			} else if valCtx.KEY() != nil {
				searchText = valCtx.KEY().GetText()
			} else {
				v.errors = append(v.errors, fmt.Sprintf("unsupported value type: %s", valCtx.GetText()))
				return ErrorConditionLiteral
			}
		}
		conds, ok := v.compile(storageKey(v.fullTextColumn), qbtypes.FilterOperatorRegexp, FormatFullTextSearch(searchText))
		if !ok {
			return ErrorConditionLiteral
		}
		if len(conds) == 0 {
			return SkipConditionLiteral
		}
		if len(conds) == 1 {
			return conds[0]
		}
		return v.builder.Or(conds...)
	}

	return ErrorConditionLiteral // Should not happen with valid input
}

// VisitComparison handles all comparison operators.
func (v *filterExpressionVisitor) VisitComparison(ctx *grammar.ComparisonContext) any {
	key := v.Visit(ctx.Key()).(*telemetrytypes.TelemetryFieldKey)

	// Handle EXISTS specially
	if ctx.EXISTS() != nil {
		op := qbtypes.FilterOperatorExists
		if ctx.NOT() != nil {
			op = qbtypes.FilterOperatorNotExists
		}

		conds, ok := v.buildConditions(key, op, nil)
		if !ok {
			return ErrorConditionLiteral
		}

		if len(conds) == 0 {
			return SkipConditionLiteral
		}
		// if there is only one condition, return it directly, one less `()` wrapper
		if len(conds) == 1 {
			return conds[0]
		}
		if op.IsNegativeOperator() {
			return v.builder.And(conds...)
		}
		return v.builder.Or(conds...)
	}

	// Handle IN clause
	if ctx.InClause() != nil || ctx.NotInClause() != nil {

		var values []any
		var retValue any
		if ctx.InClause() != nil {
			retValue = v.Visit(ctx.InClause())
		} else if ctx.NotInClause() != nil {
			retValue = v.Visit(ctx.NotInClause())
		}
		switch ret := retValue.(type) {
		case []any:
			values = ret
		case any:
			values = []any{ret}
		}

		if len(values) == 1 {
			if var_, ok := values[0].(string); ok {
				// check if this is a variables
				var ok bool
				var varItem qbtypes.VariableItem
				varItem, ok = v.variables[var_]
				// if not present, try without `$` prefix
				if !ok && len(var_) > 0 {
					varItem, ok = v.variables[var_[1:]]
				}

				if ok {
					// we have a variable, now check for dynamic variable
					if varItem.Type == qbtypes.DynamicVariableType {
						// check if it is special value to skip entire filter, if so skip it
						if all_, ok := varItem.Value.(string); ok && all_ == "__all__" {
							return SkipConditionLiteral
						}
					}
					switch varValues := varItem.Value.(type) {
					case []any:
						if len(varValues) == 0 {
							v.errors = append(v.errors, fmt.Sprintf("malformed request payload: variable `%s` used in expression has an empty list value", strings.TrimPrefix(var_, "$")))
							return ErrorConditionLiteral
						}
						values = varValues
					case any:
						values = []any{varValues}
					}
				}
			}
		}

		op := qbtypes.FilterOperatorIn
		if ctx.NotInClause() != nil {
			op = qbtypes.FilterOperatorNotIn
		}

		conds, ok := v.buildConditions(key, op, values)
		if !ok {
			return ErrorConditionLiteral
		}

		if len(conds) == 0 {
			return SkipConditionLiteral
		}
		if len(conds) == 1 {
			return conds[0]
		}
		if op.IsNegativeOperator() {
			return v.builder.And(conds...)
		}
		return v.builder.Or(conds...)
	}

	// Handle BETWEEN
	if ctx.BETWEEN() != nil {
		op := qbtypes.FilterOperatorBetween
		if ctx.NOT() != nil {
			op = qbtypes.FilterOperatorNotBetween
		}

		values := ctx.AllValue()
		if len(values) != 2 {
			return SkipConditionLiteral
		}

		value1 := v.Visit(values[0])
		value2 := v.Visit(values[1])

		switch value1.(type) {
		case float64:
			if _, ok := value2.(float64); !ok {
				v.errors = append(v.errors, fmt.Sprintf("value type mismatch for key %s: expected number for both operands", key.Name))
				return ErrorConditionLiteral
			}
		case string:
			if _, ok := value2.(string); !ok {
				v.errors = append(v.errors, fmt.Sprintf("value type mismatch for key %s: expected string for both operands", key.Name))
				return ErrorConditionLiteral
			}
		default:
			v.errors = append(v.errors, fmt.Sprintf("value type mismatch for key %s: operands must be number or string", key.Name))
			return ErrorConditionLiteral
		}

		conds, ok := v.buildConditions(key, op, []any{value1, value2})
		if !ok {
			return ErrorConditionLiteral
		}
		if len(conds) == 0 {
			return SkipConditionLiteral
		}
		if len(conds) == 1 {
			return conds[0]
		}
		if op.IsNegativeOperator() {
			return v.builder.And(conds...)
		}
		return v.builder.Or(conds...)
	}

	// Get all values for operations that need them
	values := ctx.AllValue()
	if len(values) > 0 {
		value := v.Visit(values[0])

		if var_, ok := value.(string); ok {
			// check if this is a variables
			var ok bool
			var varItem qbtypes.VariableItem
			varItem, ok = v.variables[var_]
			// if not present, try without `$` prefix
			if !ok && len(var_) > 0 {
				varItem, ok = v.variables[var_[1:]]
			}

			if ok {
				switch varValues := varItem.Value.(type) {
				case []any:
					if len(varValues) == 0 {
						v.errors = append(v.errors, fmt.Sprintf("malformed request payload: variable `%s` used in expression has an empty list value", strings.TrimPrefix(var_, "$")))
						return ErrorConditionLiteral
					}
					value = varValues[0]
				case any:
					value = varValues
				}
			}
		}

		var op qbtypes.FilterOperator

		// Handle each type of comparison
		if ctx.EQUALS() != nil {
			op = qbtypes.FilterOperatorEqual
		} else if ctx.NOT_EQUALS() != nil || ctx.NEQ() != nil {
			op = qbtypes.FilterOperatorNotEqual
		} else if ctx.LT() != nil {
			op = qbtypes.FilterOperatorLessThan
		} else if ctx.LE() != nil {
			op = qbtypes.FilterOperatorLessThanOrEq
		} else if ctx.GT() != nil {
			op = qbtypes.FilterOperatorGreaterThan
		} else if ctx.GE() != nil {
			op = qbtypes.FilterOperatorGreaterThanOrEq
		} else if ctx.LIKE() != nil {
			op = qbtypes.FilterOperatorLike
			if ctx.NOT() != nil {
				op = qbtypes.FilterOperatorNotLike
			}
			v.warnIfLikeWithoutWildcards("LIKE", value)
		} else if ctx.ILIKE() != nil {
			op = qbtypes.FilterOperatorILike
			if ctx.NOT() != nil {
				op = qbtypes.FilterOperatorNotILike
			}
			v.warnIfLikeWithoutWildcards("ILIKE", value)
		} else if ctx.REGEXP() != nil {
			op = qbtypes.FilterOperatorRegexp
			if ctx.NOT() != nil {
				op = qbtypes.FilterOperatorNotRegexp
			}
		} else if ctx.CONTAINS() != nil {
			op = qbtypes.FilterOperatorContains
			if ctx.NOT() != nil {
				op = qbtypes.FilterOperatorNotContains
			}
		}

		conds, ok := v.buildConditions(key, op, value)
		if !ok {
			return ErrorConditionLiteral
		}

		if len(conds) == 0 {
			return SkipConditionLiteral
		}
		if len(conds) == 1 {
			return conds[0]
		}
		if op.IsNegativeOperator() {
			return v.builder.And(conds...)
		}
		return v.builder.Or(conds...)
	}

	return ErrorConditionLiteral // Should not happen with valid input
}

// warnIfLikeWithoutWildcards adds a guidance warning when LIKE/ILIKE is used without wildcards.
func (v *filterExpressionVisitor) warnIfLikeWithoutWildcards(op string, value any) {
	if hasLikeWildcards(value) {
		return
	}

	msg := op + " operator used without wildcards (% or _). Consider using = operator for exact matches or add wildcards for pattern matching."
	v.warnings = append(v.warnings, msg)
	if v.mainWarnURL == "" {
		v.mainWarnURL = stringMatchingOperatorDocURL
	}
}

// VisitInClause handles IN expressions.
func (v *filterExpressionVisitor) VisitInClause(ctx *grammar.InClauseContext) any {
	if ctx.ValueList() != nil {
		return v.Visit(ctx.ValueList())
	}
	return v.Visit(ctx.Value())
}

// VisitNotInClause handles NOT IN expressions.
func (v *filterExpressionVisitor) VisitNotInClause(ctx *grammar.NotInClauseContext) any {
	if ctx.ValueList() != nil {
		return v.Visit(ctx.ValueList())
	}
	return v.Visit(ctx.Value())
}

// VisitValueList handles comma-separated value lists.
func (v *filterExpressionVisitor) VisitValueList(ctx *grammar.ValueListContext) any {
	values := ctx.AllValue()

	parts := []any{}
	for _, val := range values {
		parts = append(parts, v.Visit(val))
	}

	return parts
}

// VisitFullText handles standalone quoted strings for full-text search.
func (v *filterExpressionVisitor) VisitFullText(ctx *grammar.FullTextContext) any {
	if v.skipFullTextFilter {
		// A skipped FT term must be treated as TrueConditionLiteral, not "".
		// Returning "" would silently drop this branch from an OR, incorrectly
		// excluding rows that could match the FT condition on the real table.
		return SkipConditionLiteral
	}

	var text string

	if ctx.QUOTED_TEXT() != nil {
		text = trimQuotes(ctx.QUOTED_TEXT().GetText())
	} else if ctx.FREETEXT() != nil {
		text = ctx.FREETEXT().GetText()
	}

	if v.fullTextColumn == nil {
		v.errors = append(v.errors, "full text search is not supported")
		return ErrorConditionLiteral
	}
	conds, ok := v.compile(storageKey(v.fullTextColumn), qbtypes.FilterOperatorRegexp, FormatFullTextSearch(text))
	if !ok {
		return ErrorConditionLiteral
	}

	if len(conds) == 0 {
		return SkipConditionLiteral
	}
	if len(conds) == 1 {
		return conds[0]
	}
	return v.builder.Or(conds...)
}

// VisitFunctionCall handles function calls like has(), hasAny(), etc.
func (v *filterExpressionVisitor) VisitFunctionCall(ctx *grammar.FunctionCallContext) any {
	// Get function name based on which token is present
	var functionName string
	var operator qbtypes.FilterOperator
	if ctx.HAS() != nil {
		functionName = "has"
		operator = qbtypes.FilterOperatorHas
	} else if ctx.HASANY() != nil {
		functionName = "hasAny"
		operator = qbtypes.FilterOperatorHasAny
	} else if ctx.HASALL() != nil {
		functionName = "hasAll"
		operator = qbtypes.FilterOperatorHasAll
	} else if ctx.HASTOKEN() != nil {
		functionName = "hasToken"
		operator = qbtypes.FilterOperatorHasToken
	} else {
		// Default fallback
		v.errors = append(v.errors, fmt.Sprintf("unknown function `%s`", ctx.GetText()))
		return ErrorConditionLiteral
	}
	params := v.Visit(ctx.FunctionParamList()).([]any)

	if len(params) < 2 {
		v.errors = append(v.errors, fmt.Sprintf("function `%s` expects key and value parameters", functionName))
		return ErrorConditionLiteral
	}

	key, ok := params[0].(*telemetrytypes.TelemetryFieldKey)
	if !ok {
		v.errors = append(v.errors, fmt.Sprintf("function `%s` expects key parameter to be a field key", functionName))
		return ErrorConditionLiteral
	}

	value, err := normalizeFunctionValue(operator, functionName, params[1:])
	if err != nil {
		v.errors = append(v.errors, err.Error())
		return ErrorConditionLiteral
	}

	conds, ok := v.buildConditions(key, operator, value)
	if !ok {
		return ErrorConditionLiteral
	}

	if len(conds) == 0 {
		return SkipConditionLiteral
	}
	if len(conds) == 1 {
		return conds[0]
	}
	return v.builder.Or(conds...)
}

// normalizeFunctionValue validates and normalizes the value argument(s) of a has-family
// function call, returning them in the wrapper slice the condition builder unwraps.
//
//   - has/hasToken take exactly one scalar value. More than one argument, or an array
//     argument, is rejected rather than silently dropping the extras.
//   - hasAny/hasAll take a set of values, supplied either as a single array literal
//     (hasAny(k, ['a','b'])) or as several scalar arguments (hasAny(k, 'a', 'b')); the
//     latter are folded into one list so no argument is silently ignored.
func normalizeFunctionValue(operator qbtypes.FilterOperator, functionName string, valueParams []any) (any, error) {
	switch operator {
	case qbtypes.FilterOperatorHas, qbtypes.FilterOperatorHasToken:
		if len(valueParams) != 1 {
			return nil, errors.NewInvalidInputf(errors.CodeInvalidInput, "function `%s` expects exactly one value argument", functionName)
		}
		if _, isArray := valueParams[0].([]any); isArray {
			return nil, errors.NewInvalidInputf(errors.CodeInvalidInput, "function `%s` expects a single scalar value, not an array", functionName)
		}
		return valueParams, nil
	case qbtypes.FilterOperatorHasAny, qbtypes.FilterOperatorHasAll:
		// A single array literal is already the value set.
		if len(valueParams) == 1 {
			if _, isArray := valueParams[0].([]any); isArray {
				return valueParams, nil
			}
		}
		// Otherwise fold the positional scalar arguments into one list.
		values := make([]any, 0, len(valueParams))
		for _, p := range valueParams {
			if _, isArray := p.([]any); isArray {
				return nil, errors.NewInvalidInputf(errors.CodeInvalidInput, "function `%s` expects either a single array literal or scalar values, not a mix of the two", functionName)
			}
			values = append(values, p)
		}
		return []any{values}, nil
	}
	return valueParams, nil
}

// VisitSearchCall handles search('term'[, body, resource, …]): a case-insensitive
// search term plus optional field-context scopes, ORing one FilterOperatorSearch per
// scope (no scope = keyless, covering every field).
func (v *filterExpressionVisitor) VisitSearchCall(ctx *grammar.SearchCallContext) any {
	if skip, err := RejectsBodyFunction(v.storage.Traits(), qbtypes.FilterOperatorSearch); err != nil {
		v.recordError(err)
		return ErrorConditionLiteral
	} else if skip {
		return SkipConditionLiteral
	}
	// Flag scan-heavy so the statement builder attaches the cost guard.
	v.requiresCostGuard = true

	valueList := ctx.ValueList()
	if valueList == nil {
		v.errors = append(v.errors, "function `search` expects a search term, e.g. search('error')")
		return ErrorConditionLiteral
	}
	params := valueList.AllValue()
	if len(params) == 0 {
		v.errors = append(v.errors, "function `search` expects a search term, e.g. search('error')")
		return ErrorConditionLiteral
	}

	searchText, ok := searchParamText(params[0])
	if !ok {
		v.errors = append(v.errors, "function `search` expects a search term as its first argument, e.g. search('error')")
		return ErrorConditionLiteral
	}

	var fieldContexts []telemetrytypes.FieldContext
	if len(params) == 1 {
		fieldContexts = []telemetrytypes.FieldContext{telemetrytypes.FieldContextUnspecified}
	} else {
		for _, p := range params[1:] {
			scopeText, sok := searchParamText(p)
			if !sok {
				v.errors = append(v.errors, "function `search` expects each scope to be a context, e.g. search('error', body, resource)")
				return ErrorConditionLiteral
			}
			fc, fok := telemetrytypes.FieldContextFromText(scopeText)
			if !fok {
				v.errors = append(v.errors, fmt.Sprintf("invalid search scope %q; expected a field context such as attribute or resource", scopeText))
				return ErrorConditionLiteral
			}
			fieldContexts = append(fieldContexts, fc)
		}
	}
	term := SearchTerm{Text: searchText}
	if len(params) > 1 {
		term.Contexts = fieldContexts
	}
	v.searchTerms = append(v.searchTerms, term)

	var conds []string
	for _, fieldContext := range fieldContexts {
		key := telemetrytypes.NewTelemetryFieldKey("", fieldContext, telemetrytypes.FieldDataTypeUnspecified)
		scoped, cok := v.compile(storageKey(key), qbtypes.FilterOperatorSearch, searchText)
		if !cok {
			return ErrorConditionLiteral
		}
		conds = append(conds, scoped...)
	}
	if len(conds) == 0 {
		return SkipConditionLiteral
	}
	if len(conds) == 1 {
		return conds[0]
	}
	return v.builder.Or(conds...)
}

// PatternFilterer is a storage that can keep the logs of given log patterns.
type PatternFilterer interface {
	PatternCondition(ctx context.Context, q qbtypes.QueryInfo, patterns []string, negated bool, sb *sqlbuilder.SelectBuilder) (string, error)
}

// VisitPatternCall handles pattern('<pattern text>'[, ...]): the logs whose
// pattern is one of the given pattern texts.
func (v *filterExpressionVisitor) VisitPatternCall(ctx *grammar.PatternCallContext) any {
	if v.storage.Traits().Split == qbtypes.FingerprintOfSplit {
		// the main query evaluates it
		return SkipConditionLiteral
	}
	filterer, ok := v.storage.(PatternFilterer)
	if !ok {
		v.errors = append(v.errors, "function `pattern` is supported only for logs")
		return ErrorConditionLiteral
	}
	var patterns []string
	if valueList := ctx.ValueList(); valueList != nil {
		for _, param := range valueList.AllValue() {
			pattern, ok := searchParamText(param)
			if !ok {
				v.errors = append(v.errors, "function `pattern` expects pattern texts, e.g. pattern('User <*> logged in')")
				return ErrorConditionLiteral
			}
			patterns = append(patterns, pattern)
		}
	}

	condition, err := filterer.PatternCondition(v.context, v.query, patterns, v.negations%2 == 1, v.builder)
	if err != nil {
		v.recordError(err)
		return ErrorConditionLiteral
	}
	return condition
}

// searchParamText returns an argument's raw token text (quoted or bare) rather than its
// visited value, so a bare word stays literal and search(1000000) isn't "1e+06".
func searchParamText(val grammar.IValueContext) (string, bool) {
	if val == nil {
		return "", false
	}
	if val.QUOTED_TEXT() != nil {
		return trimQuotes(val.QUOTED_TEXT().GetText()), true
	}
	return val.GetText(), true
}

// VisitFunctionParamList handles the parameter list for function calls.
func (v *filterExpressionVisitor) VisitFunctionParamList(ctx *grammar.FunctionParamListContext) any {
	params := ctx.AllFunctionParam()
	parts := make([]any, len(params))

	for i, param := range params {
		parts[i] = v.Visit(param)
	}

	return parts
}

// VisitFunctionParam handles individual parameters in function calls.
func (v *filterExpressionVisitor) VisitFunctionParam(ctx *grammar.FunctionParamContext) any {
	if ctx.Key() != nil {
		return v.Visit(ctx.Key())
	} else if ctx.Value() != nil {
		return v.Visit(ctx.Value())
	} else if ctx.Array() != nil {
		return v.Visit(ctx.Array())
	}

	return ErrorConditionLiteral // Should not happen with valid input
}

// VisitArray handles array literals.
func (v *filterExpressionVisitor) VisitArray(ctx *grammar.ArrayContext) any {
	return v.Visit(ctx.ValueList())
}

// VisitValue handles literal values: strings, numbers, booleans.
func (v *filterExpressionVisitor) VisitValue(ctx *grammar.ValueContext) any {
	if ctx.QUOTED_TEXT() != nil {
		txt := ctx.QUOTED_TEXT().GetText()
		// trim quotes and return the value
		return trimQuotes(txt)
	} else if ctx.NUMBER() != nil {
		number, err := strconv.ParseFloat(ctx.NUMBER().GetText(), 64)
		if err != nil {
			v.errors = append(v.errors, fmt.Sprintf("failed to parse number %s", ctx.NUMBER().GetText()))
			return ErrorConditionLiteral
		}
		return number
	} else if ctx.BOOL() != nil {
		// Convert to ClickHouse boolean literal
		boolText := strings.ToLower(ctx.BOOL().GetText())
		return boolText == TrueConditionLiteral
	} else if ctx.KEY() != nil {
		// Why do we have a KEY context here?
		// When the user writes an expression like `service.name=redis`
		// The `redis` part is a VALUE context but parsed as a KEY token
		// so we return the text as is
		return ctx.KEY().GetText()
	}

	return ErrorConditionLiteral // Should not happen with valid input
}

// VisitKey resolves a field/column reference to its parsed key. It makes no
// decisions — the condition builder owns those.
func (v *filterExpressionVisitor) VisitKey(ctx *grammar.KeyContext) any {
	fieldKey := telemetrytypes.GetFieldKeyFromKeyText(ctx.GetText())
	return &fieldKey
}

// buildConditions resolves and compiles one filter term. It folds the
// warnings and errors into the visitor state. ok is false when it recorded
// an error.
func (v *filterExpressionVisitor) buildConditions(key *telemetrytypes.TelemetryFieldKey, op qbtypes.FilterOperator, value any) ([]string, bool) {
	if skip, err := RejectsBodyFunction(v.storage.Traits(), op); err != nil {
		v.recordError(err)
		return nil, false
	} else if skip {
		return nil, true
	}
	resolved, err := Resolve(v.context, v.query, v.storage, key, op, value, v.fieldKeys)
	if err != nil {
		v.recordError(err)
		return nil, false
	}
	v.addWarnings(resolved.Warnings, resolved.Ambiguous)
	return v.compile(resolved, op, value)
}

// compile turns a resolved term into its conditions, folding the storage's
// warnings into the visitor state.
func (v *filterExpressionVisitor) compile(resolved qbtypes.Resolved, op qbtypes.FilterOperator, value any) ([]string, bool) {
	conds, warns, err := Condition(v.context, v.query, v.storage, resolved, v.skipResourceFilter, op, value, v.builder)
	if err != nil {
		v.recordError(err)
		return nil, false
	}
	v.addWarnings(warns, resolved.Ambiguous)
	return conds, true
}

func (v *filterExpressionVisitor) recordError(err error) {
	_, _, _, _, errURL, _ := errors.Unwrapb(err)
	assignIfEmpty(&v.mainErrorURL, errURL)
	v.errors = append(v.errors, err.Error())
}

// storageKey is a key the storage knows without metadata, resolved as
// itself: the full-text column, or a search() scope that names a set of
// columns. It is a fallback key: the fingerprint sub-query cannot serve it,
// so the main query keeps it when the split runs.
func storageKey(key *telemetrytypes.TelemetryFieldKey) qbtypes.Resolved {
	return qbtypes.Resolved{
		Key:          key,
		Fields:       []*telemetrytypes.LogicalField{telemetrytypes.SingleLogicalField(key.Name, key)},
		FromFallback: true,
	}
}

// addWarnings appends de-duplicated warnings to the visitor. ambiguous marks warnings
// from a multi-match key so the field-context doc URL is attached.
func (v *filterExpressionVisitor) addWarnings(warns []string, ambiguous bool) {
	for _, w := range warns {
		if w == "" || v.keysWithWarnings[w] {
			continue
		}
		v.keysWithWarnings[w] = true
		v.warnings = append(v.warnings, w)
		if ambiguous {
			assignIfEmpty(&v.mainWarnURL, FieldContextDataTypesDocURL)
		}
	}
}

// hasLikeWildcards checks if a value contains LIKE wildcards (% or _).
func hasLikeWildcards(value any) bool {
	str, ok := value.(string)
	if !ok {
		return false
	}
	return strings.Contains(str, "%") || strings.Contains(str, "_")
}

func trimQuotes(txt string) string {
	if len(txt) >= 2 {
		if (txt[0] == '"' && txt[len(txt)-1] == '"') ||
			(txt[0] == '\'' && txt[len(txt)-1] == '\'') {
			txt = txt[1 : len(txt)-1]
		}
	}

	// unescape so clickhouse-go can escape it
	// https://github.com/ClickHouse/clickhouse-go/blob/6c5ddb38dd2edc841a3b927711b841014759bede/bind.go#L278
	txt = strings.ReplaceAll(txt, `\\`, `\`)
	txt = strings.ReplaceAll(txt, `\'`, `'`)
	return txt
}

func assignIfEmpty(s *string, value string) {
	if *s == "" {
		*s = value
	}
}

// familySpellings returns the storage spellings for the selector. Metrics
// add the span-metrics label layout.
func familySpellings(selector telemetrytypes.FieldKeySelector) []string {
	if selector.Signal == telemetrytypes.SignalMetrics {
		return MetricLabelSpellings(selector)
	}
	return semconv.Members(semconv.KindAttribute, selector)
}

// matchingLogicalFields resolves the key against the metadata map. Members
// of one family group into one logical field per (signal, context, data
// type) identity, current first. Every other match is its own single-member
// field. The length of the result is the ambiguity: a family is never
// ambiguous with itself. Members alias the map entries. With families off,
// only the requested name is looked up. The key's own signal wins over the
// query's signal.
func matchingLogicalFields(familiesOn bool, signal telemetrytypes.Signal, metric *telemetrytypes.MetricContext, field *telemetrytypes.TelemetryFieldKey, fieldKeys map[string][]*telemetrytypes.TelemetryFieldKey) []*telemetrytypes.LogicalField {
	members := []string{field.Name}
	if familiesOn {
		if field.Signal != telemetrytypes.SignalUnspecified {
			signal = field.Signal
		}
		members = familySpellings(telemetrytypes.FieldKeySelector{
			Name:          field.Name,
			Signal:        signal,
			FieldContext:  field.FieldContext,
			MetricContext: metric,
		})
	}
	matches := collectMemberMatches(field, members, metric, fieldKeys)
	return groupIntoLogicalFields(field.Name, len(members) > 1, matches)
}

// memberMatch pairs a metadata entry with the family rank of the member name
// it matched under. The stored name of a context-prefixed match differs from
// the member name, so the rank must travel with the match.
type memberMatch struct {
	key  *telemetrytypes.TelemetryFieldKey
	rank int
}

// collectMemberMatches finds the metadata entries for every member spelling,
// under the member name and under its context-prefixed spelling, because a
// context can be part of a stored name. An unspecified context or data type
// matches any.
func collectMemberMatches(field *telemetrytypes.TelemetryFieldKey, members []string, metric *telemetrytypes.MetricContext, fieldKeys map[string][]*telemetrytypes.TelemetryFieldKey) []memberMatch {
	matches := make([]memberMatch, 0)
	collect := func(lookupName string, rank int, memberName string, contextMatched bool) {
		for _, item := range fieldKeys[lookupName] {
			// A context-prefixed lookup matched the context through the key.
			if !contextMatched && field.FieldContext != telemetrytypes.FieldContextUnspecified && field.FieldContext != item.FieldContext {
				continue
			}
			if field.FieldDataType != telemetrytypes.FieldDataTypeUnspecified && field.FieldDataType != item.FieldDataType {
				continue
			}
			if memberName != field.Name {
				// A sibling can match a same-named field where the family does
				// not apply, so the member must be a spelling of the requested
				// name for the entry's own signal and context.
				spellings := familySpellings(telemetrytypes.FieldKeySelector{
					Name:          field.Name,
					Signal:        item.Signal,
					FieldContext:  item.FieldContext,
					MetricContext: metric,
				})
				if !slices.Contains(spellings, memberName) {
					continue
				}
			}
			matches = append(matches, memberMatch{key: item, rank: rank})
		}
	}

	for rank, member := range members {
		collect(member, rank, member, false)
	}
	if field.FieldContext != telemetrytypes.FieldContextUnspecified {
		for rank, member := range members {
			collect(fmt.Sprintf("%s.%s", field.FieldContext.StringValue(), member), rank, member, true)
		}
	}
	return matches
}

// groupIntoLogicalFields groups a string entry of a family signal under the
// resource or attribute context by its (signal, context, data type)
// identity. Every other entry is its own single-member field. Members sort
// by family rank, not by lookup order.
func groupIntoLogicalFields(requestedName string, familyMode bool, matches []memberMatch) []*telemetrytypes.LogicalField {
	fields := make([]*telemetrytypes.LogicalField, 0, len(matches))
	groups := make(map[string]*telemetrytypes.LogicalField)
	ranks := make(map[*telemetrytypes.TelemetryFieldKey]int)

	for _, match := range matches {
		familySignal := match.key.Signal == telemetrytypes.SignalTraces ||
			match.key.Signal == telemetrytypes.SignalLogs ||
			match.key.Signal == telemetrytypes.SignalMetrics
		familyContext := match.key.FieldContext == telemetrytypes.FieldContextResource ||
			match.key.FieldContext == telemetrytypes.FieldContextAttribute
		if !familyMode || !familySignal || !familyContext || match.key.FieldDataType != telemetrytypes.FieldDataTypeString {
			fields = append(fields, telemetrytypes.SingleLogicalField(requestedName, match.key))
			continue
		}

		identity := match.key.Signal.StringValue() + ";" + match.key.FieldContext.StringValue() + ";" + match.key.FieldDataType.StringValue()
		group, ok := groups[identity]
		if !ok {
			group = &telemetrytypes.LogicalField{
				Name:          requestedName,
				Signal:        match.key.Signal,
				FieldContext:  match.key.FieldContext,
				FieldDataType: match.key.FieldDataType,
			}
			groups[identity] = group
			fields = append(fields, group)
		}
		alreadyMember := slices.ContainsFunc(group.Members, func(member *telemetrytypes.TelemetryFieldKey) bool {
			return member.Name == match.key.Name
		})
		if alreadyMember {
			continue
		}
		ranks[match.key] = match.rank
		group.Members = append(group.Members, match.key)
	}

	for _, logical := range fields {
		slices.SortStableFunc(logical.Members, func(a, b *telemetrytypes.TelemetryFieldKey) int {
			return ranks[a] - ranks[b]
		})
	}
	return fields
}
