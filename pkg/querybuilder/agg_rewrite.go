package querybuilder

import (
	"context"
	"fmt"
	"log/slog"
	"maps"
	"slices"
	"strings"
	"unicode"

	chparser "github.com/AfterShip/clickhouse-sql-parser/parser"
	"github.com/antlr4-go/antlr/v4"
	"github.com/huandu/go-sqlbuilder"

	"github.com/SigNoz/signoz/pkg/clickhousesql"
	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/factory"
	"github.com/SigNoz/signoz/pkg/flagger"
	grammar "github.com/SigNoz/signoz/pkg/parser/filterquery/grammar"
	qbtypes "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

const argumentPlaceholderPrefix = "__signoz_argument_"

var _ qbtypes.AggExprRewriter = (*aggExprRewriter)(nil)

// TraceAggregationExpr is a rewritten trace-level aggregation expression over
// per-trace scan column aliases.
type TraceAggregationExpr struct {
	Used   map[string]struct{}
	expr   string
	isRate bool
}

func (t TraceAggregationExpr) Rendered(rateInterval uint64) string {
	if t.isRate {
		return fmt.Sprintf("%s/%d", t.expr, rateInterval)
	}
	return t.expr
}

// RewriteTraceAggregation returns (zero, false, nil) for span expressions.
// Bare counts, rates and distinct trace IDs use spans unless aggregateOver is explicitly traces.
func RewriteTraceAggregation(expr string, traceCols map[string]struct{}, aggregateOver qbtypes.AggregateOver) (TraceAggregationExpr, bool, error) {
	item, arguments, err := parseAggregation(expr)
	if err != nil {
		return TraceAggregationExpr{}, false, err
	}

	used := make(map[string]struct{})
	var hasTrace, hasSpan bool

	validateTraceCol := func(ref, col string) error {
		// trace_id is always selected by the per-trace scan (count(trace.trace_id)
		// counts traces); everything else must be a scope column.
		if col == "trace_id" {
			return nil
		}
		if _, known := traceCols[col]; !known {
			return errors.NewInvalidInputf(errors.CodeInvalidInput,
				"unknown trace-level aggregation column %q; usable columns: %s", ref, strings.Join(slices.Sorted(maps.Keys(traceCols)), ", "))
		}
		return nil
	}

	visitor := &exprVisitor{
		arguments: arguments,
		rewritePredicate: func(fnName string, origPred string, arg chparser.Expr) (chparser.Expr, error) {
			tree, _, err := parseSearchExpression(origPred)
			if err != nil {
				return nil, err
			}
			if traceRef, _ := classifyKeys(tree, nil); traceRef {
				return nil, errTraceColumnInCombinator(fnName)
			}
			hasSpan = true
			return arg, nil
		},
		rewriteValue: func(fnName string, aggFunc AggrFunc, key telemetrytypes.TelemetryFieldKey, orig string, arg chparser.Expr) (chparser.Expr, error) {
			if key.FieldContext != telemetrytypes.FieldContextTrace || key.Name == "" {
				hasSpan = true
				return arg, nil
			}
			if aggFunc.FuncCombinator {
				return nil, errTraceColumnInCombinator(fnName)
			}
			if key.FieldDataType != telemetrytypes.FieldDataTypeUnspecified {
				return nil, errors.NewInvalidInputf(errors.CodeInvalidInput, "type suffixes are not supported on trace-level aggregation columns")
			}
			if err := validateTraceCol(orig, key.Name); err != nil {
				return nil, err
			}
			if key.Name != "trace_id" {
				used[key.Name] = struct{}{}
			}
			hasTrace = true
			if isBareIdentifier(key.Name) {
				return &chparser.Ident{Name: key.Name}, nil
			}
			return parseFragment(clickhousesql.Identifier(key.Name))
		},
		onZeroArg: func() {
			if aggregateOver == qbtypes.AggregateOverTraces {
				hasTrace = true
			} else {
				hasSpan = true
			}
		},
		countTraceID: func(key telemetrytypes.TelemetryFieldKey, distinct bool) bool {
			if key.FieldDataType != telemetrytypes.FieldDataTypeUnspecified {
				return false
			}
			switch key.FieldContext {
			case telemetrytypes.FieldContextTrace:
				if key.Name != "trace_id" {
					return false
				}
			case telemetrytypes.FieldContextSpan, telemetrytypes.FieldContextUnspecified:
				if aggregateOver != qbtypes.AggregateOverTraces || !distinct || (key.Name != "trace_id" && key.Name != "traceID") {
					return false
				}
			default:
				return false
			}
			hasTrace = true
			return true
		},
		onBareColumn: func(ref string, key telemetrytypes.TelemetryFieldKey) error {
			if key.FieldContext != telemetrytypes.FieldContextTrace || key.Name == "" {
				hasSpan = true
				return nil
			}
			if err := validateTraceCol(ref, key.Name); err != nil {
				return err
			}
			return errors.NewInvalidInputf(errors.CodeInvalidInput,
				"trace-level column %q must be inside an aggregation function (e.g. avg(%s))", ref, ref)
		},
	}

	if err := item.Accept(visitor); err != nil {
		return TraceAggregationExpr{}, false, err
	}
	if !hasTrace {
		return TraceAggregationExpr{}, false, nil
	}
	if hasSpan {
		return TraceAggregationExpr{}, false, errors.NewInvalidInputf(errors.CodeInvalidInput,
			"aggregation %q mixes trace-level (trace.) and span-level columns; use one domain per aggregation", expr)
	}
	// The interval divides the rendered expression as a whole, so a second aggregation
	// alongside the rate would be divided too.
	if visitor.isRate && visitor.aggCount > 1 {
		return TraceAggregationExpr{}, false, errors.NewInvalidInputf(errors.CodeInvalidInput,
			"aggregation %q combines a rate with another aggregation; the rate interval would divide both, so give each its own aggregation", expr)
	}
	return TraceAggregationExpr{expr: chparser.Format(item), Used: used, isRate: visitor.isRate}, true, nil
}

func NewAggExprRewriter(
	settings factory.ProviderSettings,
	fullTextColumn *telemetrytypes.TelemetryFieldKey,
	storage qbtypes.Storage,
	fl flagger.Flagger,
	signal telemetrytypes.Signal,
) *aggExprRewriter {
	set := factory.NewScopedProviderSettings(settings, "github.com/SigNoz/signoz/pkg/querybuilder/agg_rewrite")

	return &aggExprRewriter{
		logger:         set.Logger(),
		fullTextColumn: fullTextColumn,
		storage:        storage,
		flagger:        fl,
		signal:         signal,
	}
}

// Rewrite parses the given aggregation expression, maps the column, and condition to
// valid data source column and condition expression, and returns the rewritten expression
// and the args if the parametric aggregation function is used.
func (r *aggExprRewriter) Rewrite(
	ctx context.Context,
	orgID valuer.UUID,
	startNs uint64,
	endNs uint64,
	expr string,
	rateInterval uint64,
	keys map[string][]*telemetrytypes.TelemetryFieldKey,
) (string, []any, []string, error) {
	item, arguments, err := parseAggregation(expr)
	if err != nil {
		return "", nil, nil, err
	}

	query := NewQueryInfo(ctx, orgID, r.flagger, r.signal, nil, startNs, endNs)
	var chArgs []any
	var warnings []string

	visitor := &exprVisitor{
		arguments: arguments,
		rewritePredicate: func(fnName string, origPred string, _ chparser.Expr) (chparser.Expr, error) {
			whereClause, err := PrepareWhereClause(
				origPred,
				FilterExprVisitorOpts{
					Context:        ctx,
					Query:          query,
					Storage:        r.storage,
					Logger:         r.logger,
					FieldKeys:      keys,
					FullTextColumn: r.fullTextColumn,
				},
			)
			if err != nil {
				return nil, err
			}
			// The search scan budget applies only to the filter.
			if whereClause.RequiresCostGuard {
				return nil, errors.NewInvalidInputf(errors.CodeInvalidInput, "function `search` is not supported inside an aggregation").WithSuggestions("use `search` in the filter")
			}
			warnings = append(warnings, whereClause.Warnings...)
			if whereClause.IsEmpty() {
				return nil, errors.NewInvalidInputf(errors.CodeInvalidInput, "invalid predicate argument for %q: %q", strings.ToLower(fnName), origPred)
			}

			newPred, predArgs := whereClause.WhereClause.BuildWithFlavor(sqlbuilder.ClickHouse)
			newPred = sqlbuilder.Escape(strings.TrimPrefix(newPred, "WHERE"))
			parsedPred, err := parseFragment(newPred)
			if err != nil {
				return nil, err
			}
			chArgs = append(chArgs, predArgs...)
			return parsedPred, nil
		},
		rewriteValue: func(_ string, aggFunc AggrFunc, fieldKey telemetrytypes.TelemetryFieldKey, orig string, _ chparser.Expr) (chparser.Expr, error) {
			dataType := telemetrytypes.FieldDataTypeString
			if aggFunc.Numeric {
				dataType = telemetrytypes.FieldDataTypeFloat64
			}
			colExpr, colWarnings, err := ResolveColumn(ctx, query, r.storage, &fieldKey, dataType, keys)
			if err != nil {
				if aggFunc.FuncCombinator {
					return nil, errors.WrapInvalidInputf(err, errors.CodeInvalidInput, "failed to get table field name for %q", orig)
				}
				return nil, err
			}
			warnings = append(warnings, colWarnings...)
			return parseFragment(sqlbuilder.Escape(colExpr))
		},
	}

	if err := item.Accept(visitor); err != nil {
		return "", nil, nil, err
	}

	if visitor.isRate {
		return fmt.Sprintf("%s/%d", chparser.Format(item), rateInterval), chArgs, warnings, nil
	}
	return chparser.Format(item), chArgs, warnings, nil
}

// RewriteMulti rewrites a slice of expressions.
func (r *aggExprRewriter) RewriteMulti(
	ctx context.Context,
	orgID valuer.UUID,
	startNs uint64,
	endNs uint64,
	exprs []string,
	rateInterval uint64,
	keys map[string][]*telemetrytypes.TelemetryFieldKey,
) ([]string, [][]any, []string, error) {
	out := make([]string, len(exprs))
	var errs []error
	var chArgsList [][]any
	var warnings []string
	for i, e := range exprs {
		w, chArgs, exprWarnings, err := r.Rewrite(ctx, orgID, startNs, endNs, e, rateInterval, keys)
		if err != nil {
			errs = append(errs, err)
			out[i] = e
		} else {
			out[i] = w
			chArgsList = append(chArgsList, chArgs)
			warnings = append(warnings, exprWarnings...)
		}
	}
	if len(errs) > 0 {
		return out, nil, nil, errors.Join(errs...)
	}
	return out, chArgsList, warnings, nil
}

type aggExprRewriter struct {
	logger         *slog.Logger
	fullTextColumn *telemetrytypes.TelemetryFieldKey
	storage        qbtypes.Storage
	flagger        flagger.Flagger
	signal         telemetrytypes.Signal
}

// exprVisitor validates aggregation calls and delegates operand rewriting.
type exprVisitor struct {
	chparser.DefaultASTVisitor
	arguments        map[string]string
	rewritePredicate func(fnName string, origPred string, arg chparser.Expr) (chparser.Expr, error)
	rewriteValue     func(fnName string, aggFunc AggrFunc, key telemetrytypes.TelemetryFieldKey, orig string, arg chparser.Expr) (chparser.Expr, error)
	onZeroArg        func()
	countTraceID     func(telemetrytypes.TelemetryFieldKey, bool) bool
	onBareColumn     func(ref string, key telemetrytypes.TelemetryFieldKey) error
	stack            []chparser.Expr
	aggCount         int
	isRate           bool
}

func (v *exprVisitor) Enter(expr chparser.Expr) { v.stack = append(v.stack, expr) }
func (v *exprVisitor) Leave(_ chparser.Expr)    { v.stack = v.stack[:len(v.stack)-1] }

func (v *exprVisitor) parent() chparser.Expr {
	if len(v.stack) < 2 {
		return nil
	}
	return v.stack[len(v.stack)-2]
}

func (v *exprVisitor) inFunction() bool {
	for i := len(v.stack) - 2; i >= 0; i-- {
		if _, ok := v.stack[i].(*chparser.FunctionExpr); ok {
			return true
		}
	}
	return false
}

func (v *exprVisitor) VisitPath(p *chparser.Path) error {
	if v.onBareColumn == nil || v.inFunction() {
		return nil
	}
	ref := chparser.Format(p)
	return v.onBareColumn(ref, telemetrytypes.GetFieldKeyFromKeyText(ref))
}

func (v *exprVisitor) VisitIdent(i *chparser.Ident) error {
	if v.onBareColumn == nil || v.inFunction() {
		return nil
	}
	switch parent := v.parent().(type) {
	case *chparser.Path:
		return nil
	case *chparser.ColumnExpr:
		if parent.Alias == i {
			return nil
		}
	case *chparser.SelectItem:
		if parent.Alias == i {
			return nil
		}
	}
	return v.onBareColumn(i.Name, telemetrytypes.GetFieldKeyFromKeyText(i.Name))
}

func (v *exprVisitor) VisitFunctionExpr(fn *chparser.FunctionExpr) error {
	rawName := fn.Name.Name
	name := strings.ToLower(rawName)
	aggFunc, args, err := rewriteAggregationFunction(fn, v.arguments)
	if err != nil {
		return err
	}
	v.aggCount++
	if aggFunc.Rate {
		v.isRate = true
	}

	if aggFunc.FuncCombinator {
		origPred, err := v.argumentText(name, args[len(args)-1])
		if err != nil {
			return err
		}
		parsedPred, err := v.rewritePredicate(rawName, origPred, args[len(args)-1])
		if err != nil {
			return err
		}
		args[len(args)-1] = parsedPred
		args = args[:len(args)-1]
	}

	if len(args) == 0 && !aggFunc.FuncCombinator && v.onZeroArg != nil {
		v.onZeroArg()
	}

	for i, arg := range args {
		orig, err := v.argumentText(name, arg)
		if err != nil {
			return err
		}
		fieldKey, err := fieldKeyFromArgument(name, orig)
		if err != nil {
			return err
		}

		if v.rewriteTraceCount(fn, aggFunc, fieldKey) {
			return nil
		}

		parsed, err := v.rewriteValue(rawName, aggFunc, fieldKey, orig, arg)
		if err != nil {
			return err
		}
		args[i] = parsed
	}

	return nil
}

// Each group and time bucket already has one row per trace, so both
// count(trace.trace_id) and count(DISTINCT trace.trace_id) become count().
// Keep predicates and multi-key counts intact.
func (v *exprVisitor) rewriteTraceCount(fn *chparser.FunctionExpr, agg AggrFunc, key telemetrytypes.TelemetryFieldKey) bool {
	if v.countTraceID == nil || agg.FuncCombinator || len(fn.Params.Items.Items) != 1 {
		return false
	}

	distinct := fn.Params.Items.HasDistinct
	switch agg.Name {
	case AggrFuncCount.Name, AggrFuncRate.Name:
		// rate uses count() with the interval applied when rendering the expression.
	case AggrFuncCountDistinct.Name:
		distinct = true
	default:
		return false
	}
	if !v.countTraceID(key, distinct) {
		return false
	}

	fn.Name.Name = "count"
	fn.Params.Items.HasDistinct = false
	fn.Params.Items.Items = nil
	return true
}

func (v *exprVisitor) argumentText(name string, arg chparser.Expr) (string, error) {
	text, ok := v.arguments[chparser.Format(arg)]
	if !ok {
		return "", errors.NewInternalf(errors.CodeInternal, "argument of %q was not extracted before parsing", name)
	}
	return text, nil
}

func rewriteAggregationFunction(fn *chparser.FunctionExpr, arguments map[string]string) (AggrFunc, []chparser.Expr, error) {
	name := strings.ToLower(fn.Name.Name)
	aggFunc, ok := AggreFuncMap[valuer.NewString(name)]
	if !ok {
		return AggrFunc{}, nil, errors.NewInvalidInputf(errors.CodeInvalidInput, "unrecognized function: %s", name)
	}
	if fn.Params != nil && fn.Params.ColumnArgList != nil {
		return AggrFunc{}, nil, errors.NewInvalidInputf(errors.CodeInvalidInput, "invalid arguments for %q", name)
	}

	var args []chparser.Expr
	if fn.Params != nil && fn.Params.Items != nil {
		args = fn.Params.Items.Items
	}

	// count(*) is count()
	if len(args) == 1 && aggFunc.MinArgs == 0 && arguments[chparser.Format(args[0])] == "*" {
		fn.Params.Items.Items = nil
		args = nil
	}

	if len(args) < aggFunc.MinArgs || len(args) > aggFunc.MaxArgs {
		return AggrFunc{}, nil, errors.NewInvalidInputf(errors.CodeInvalidInput, "invalid number of arguments for %q: %d", name, len(args))
	}
	fn.Name.Name = aggFunc.FuncName
	return aggFunc, args, nil
}

// parseFragment parses a SQL expression fragment by wrapping in SELECT.
func parseFragment(sql string) (chparser.Expr, error) {
	wrapped := fmt.Sprintf("SELECT %s", sql)
	p := chparser.NewParser(wrapped)
	stmts, err := p.ParseStmts()
	if err != nil {
		return nil, errors.WrapInternalf(err, errors.CodeInternal, "failed to parse re-written expression %q", sql)
	}
	sel, ok := stmts[0].(*chparser.SelectQuery)
	if !ok {
		return nil, errors.NewInternalf(errors.CodeInternal, "unexpected statement type in re-written expression %q: %T", sql, stmts[0])
	}
	if len(sel.SelectItems) == 0 {
		return nil, errors.NewInternalf(errors.CodeInternal, "no select items in re-written expression %q", sql)
	}
	return sel.SelectItems[0].Expr, nil
}

func parseAggregation(expr string) (*chparser.SelectItem, map[string]string, error) {
	arguments := make(map[string]string)
	sql := extractArguments(expr, arguments)
	stmts, err := chparser.NewParser("SELECT " + sql).ParseStmts()
	if err != nil {
		return nil, nil, errors.WrapInvalidInputf(err, errors.CodeInvalidInput, "failed to parse aggregation expression %q", expr)
	}
	if len(stmts) != 1 {
		return nil, nil, errors.NewInvalidInputf(errors.CodeInvalidInput, "invalid aggregation expression %q", expr)
	}
	sel, ok := stmts[0].(*chparser.SelectQuery)
	if !ok || len(sel.SelectItems) != 1 || sel.SelectItems[0].Alias != nil || !isBareSelect(sel) {
		return nil, nil, errors.NewInvalidInputf(errors.CodeInvalidInput, "invalid aggregation expression %q", expr)
	}
	return sel.SelectItems[0], arguments, nil
}

func isBareSelect(sel *chparser.SelectQuery) bool {
	return sel.InnerQuery == nil &&
		sel.With == nil &&
		sel.Top == nil &&
		!sel.HasDistinct &&
		sel.DistinctOn == nil &&
		sel.From == nil &&
		sel.Window == nil &&
		sel.Prewhere == nil &&
		sel.Where == nil &&
		sel.GroupBy == nil &&
		!sel.WithTotal &&
		sel.Having == nil &&
		sel.OrderBy == nil &&
		sel.LimitBy == nil &&
		sel.Limit == nil &&
		sel.Settings == nil &&
		sel.Format == nil
}

// extractArguments replaces every argument of an aggregation call with a
// placeholder kept in arguments, because the ClickHouse parser cannot read
// filter predicates such as EXISTS or CONTAINS, or field keys with hyphens
// or slashes. Unbalanced input is returned unchanged for the parser to reject.
func extractArguments(expr string, arguments map[string]string) string {
	var out strings.Builder
	written := 0
	for i := 0; i < len(expr); i++ {
		c := expr[i]
		if c == '\'' || c == '"' || c == '`' {
			end := skipQuoted(expr, i)
			if end < 0 {
				return expr
			}
			i = end
			continue
		}
		if !isIdentifierStart(c) || (i > 0 && (isIdentifierPart(expr[i-1]) || expr[i-1] == '.')) {
			continue
		}
		nameEnd := i
		for nameEnd < len(expr) && isIdentifierPart(expr[nameEnd]) {
			nameEnd++
		}
		open := nameEnd
		for open < len(expr) && strings.ContainsRune(" \t\r\n", rune(expr[open])) {
			open++
		}
		if _, ok := AggreFuncMap[valuer.NewString(strings.ToLower(expr[i:nameEnd]))]; !ok || open == len(expr) || expr[open] != '(' {
			i = nameEnd - 1
			continue
		}
		commas, closing := scanArguments(expr, open)
		if closing < 0 {
			return expr
		}
		out.WriteString(expr[written : open+1])
		bounds := append(append([]int{open}, commas...), closing)
		for j := 1; j < len(bounds); j++ {
			if j > 1 {
				out.WriteString(", ")
			}
			text := strings.TrimSpace(expr[bounds[j-1]+1 : bounds[j]])
			// DISTINCT modifies the whole argument list, so it stays for the parser.
			if end := strings.IndexFunc(text, unicode.IsSpace); j == 1 && end > 0 && strings.EqualFold(text[:end], "DISTINCT") {
				out.WriteString("DISTINCT ")
				text = strings.TrimSpace(text[end:])
			}
			if text == "" {
				continue
			}
			placeholder := fmt.Sprintf("%s%d", argumentPlaceholderPrefix, len(arguments))
			arguments[placeholder] = text
			out.WriteString(placeholder)
		}
		written = closing
		i = closing
	}
	out.WriteString(expr[written:])
	return out.String()
}

// scanArguments returns the top-level commas and the closing parenthesis of
// the argument list that opens at open, with -1 as the closing index when the
// list is unterminated.
func scanArguments(expr string, open int) ([]int, int) {
	var commas []int
	depth := 0
	for i := open + 1; i < len(expr); i++ {
		switch expr[i] {
		case '\'', '"', '`':
			end := skipQuoted(expr, i)
			if end < 0 {
				return nil, -1
			}
			i = end
		case '(', '[':
			depth++
		case ']':
			depth--
		case ')':
			if depth == 0 {
				return commas, i
			}
			depth--
		case ',':
			if depth == 0 {
				commas = append(commas, i)
			}
		}
	}
	return nil, -1
}

// fieldKeyFromArgument reads a value argument as a single key of the filter
// grammar.
func fieldKeyFromArgument(name string, text string) (telemetrytypes.TelemetryFieldKey, error) {
	lexer := grammar.NewFilterQueryLexer(antlr.NewInputStream(text))
	lexer.RemoveErrorListeners()
	if lexer.NextToken().GetTokenType() != grammar.FilterQueryLexerKEY || lexer.NextToken().GetTokenType() != antlr.TokenEOF {
		return telemetrytypes.TelemetryFieldKey{}, errors.NewInvalidInputf(errors.CodeInvalidInput, "invalid argument for %q: %q is not a field name", name, text)
	}
	return telemetrytypes.GetFieldKeyFromKeyText(text), nil
}

// skipQuoted returns the index of the quote closing the one at start, honoring
// backslash escapes and doubled quotes, or -1 when it is unterminated.
func skipQuoted(expr string, start int) int {
	quote := expr[start]
	for i := start + 1; i < len(expr); i++ {
		switch {
		case expr[i] == '\\':
			i++
		case expr[i] == quote && i+1 < len(expr) && expr[i+1] == quote:
			i++
		case expr[i] == quote:
			return i
		}
	}
	return -1
}

func isBareIdentifier(s string) bool {
	if len(s) == 0 || !isIdentifierStart(s[0]) {
		return false
	}
	for i := 1; i < len(s); i++ {
		if !isIdentifierPart(s[i]) {
			return false
		}
	}
	return true
}

func isIdentifierStart(c byte) bool {
	return c == '_' || (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z')
}

func isIdentifierPart(c byte) bool {
	return isIdentifierStart(c) || (c >= '0' && c <= '9')
}

func errTraceColumnInCombinator(name string) error {
	return errors.NewInvalidInputf(errors.CodeInvalidInput,
		"%q over trace-level (trace.) columns is not supported; put the trace-level condition in the filter expression instead", name)
}
