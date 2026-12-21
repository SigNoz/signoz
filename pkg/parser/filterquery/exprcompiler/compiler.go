// Package exprcompiler compiles the query builder grammar into expr programs
// for the signoz_signal_to_metrics connector: a filter into a condition, an
// attribute into a value, and label keys into the attributes the connector
// copies.
package exprcompiler

import (
	"context"
	"fmt"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"time"

	"github.com/SigNoz/baseplate.go/expr"
	"github.com/antlr4-go/antlr/v4"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/parser/filterquery"
	grammar "github.com/SigNoz/signoz/pkg/parser/filterquery/grammar"
	"github.com/SigNoz/signoz/pkg/parser/filterquery/sqlcompiler"
	"github.com/SigNoz/signoz/pkg/querybuilder"
	qbtypes "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

var (
	ErrCodeExprCompilerInvalidFilter = errors.MustNewCode("expr_compiler_invalid_filter")
	ErrCodeExprCompilerInvalidValue  = errors.MustNewCode("expr_compiler_invalid_value")
	ErrCodeExprCompilerInvalidLabel  = errors.MustNewCode("expr_compiler_invalid_label")
)

// metadataLookback is the window the key resolver reads metadata over.
const metadataLookback = time.Hour

var exprEscaper = strings.NewReplacer(`\`, `\\`, `'`, `\'`, "\n", `\n`, "\r", `\r`, "\t", `\t`)

type Compiler struct {
	metadataStore telemetrytypes.MetadataStore
}

func New(metadataStore telemetrytypes.MetadataStore) *Compiler {
	return &Compiler{metadataStore: metadataStore}
}

// CompileFilter renders filter as one program that is true for the spans or
// log records to measure. An empty filter renders to an empty program, which
// the connector reads as every span or log record.
func (c *Compiler) CompileFilter(ctx context.Context, orgID valuer.UUID, signal telemetrytypes.Signal, filter string) (string, error) {
	if strings.TrimSpace(filter) == "" {
		return "", nil
	}
	tree, _, collector := filterquery.Parse(filter)
	if len(collector.Errors) > 0 {
		return "", newInvalidError(ErrCodeExprCompilerInvalidFilter, "filter", collector.Errors)
	}
	v, err := c.newVisitor(ctx, orgID, signal, filter)
	if err != nil {
		return "", err
	}

	program, _ := v.visit(tree).(string)
	if len(v.errors) > 0 {
		return "", newInvalidError(ErrCodeExprCompilerInvalidFilter, "filter", v.errors)
	}
	if _, err := expr.Compile(program, expr.TypedStatic(v.env.sample)); err != nil {
		return "", errors.Wrapf(err, errors.TypeInvalidInput, ErrCodeExprCompilerInvalidFilter, "filter does not compile as a program")
	}
	return program, nil
}

// CompileValue renders the number a sum adds or a histogram observes: the
// attribute's path, cast to a number when it is a span or log attribute.
func (c *Compiler) CompileValue(ctx context.Context, orgID valuer.UUID, signal telemetrytypes.Signal, attribute string) (string, error) {
	v, err := c.newVisitor(ctx, orgID, signal, attribute)
	if err != nil {
		return "", err
	}

	program, ok := v.renderValue(attribute)
	if !ok {
		return "", newInvalidError(ErrCodeExprCompilerInvalidValue, "aggregation.spec.attribute", v.errors)
	}
	if _, err := expr.CompileValue(program, expr.TypedStatic(v.env.sample)); err != nil {
		return "", errors.Wrapf(err, errors.TypeInvalidInput, ErrCodeExprCompilerInvalidValue, "aggregation.spec.attribute does not compile as a program")
	}
	return program, nil
}

// ResolveLabels returns each label as the qualified key the connector copies,
// resource.<key> or attribute.<key>, in the order given. A span or log field
// cannot be a label.
func (c *Compiler) ResolveLabels(ctx context.Context, orgID valuer.UUID, signal telemetrytypes.Signal, labels []string) ([]string, error) {
	v, err := c.newVisitor(ctx, orgID, signal, strings.Join(labels, " "))
	if err != nil {
		return nil, err
	}

	qualifiedLabels := make([]string, 0, len(labels))
	for _, label := range labels {
		if qualifiedLabel, ok := v.qualifyLabel(label); ok {
			qualifiedLabels = append(qualifiedLabels, qualifiedLabel)
		}
	}
	if len(v.errors) > 0 {
		return nil, newInvalidError(ErrCodeExprCompilerInvalidLabel, "labels", v.errors)
	}
	return qualifiedLabels, nil
}

// newVisitor fetches the metadata for the keys text names.
func (c *Compiler) newVisitor(ctx context.Context, orgID valuer.UUID, signal telemetrytypes.Signal, text string) (*visitor, error) {
	env, err := newEnvironment(signal)
	if err != nil {
		return nil, err
	}
	selectors := querybuilder.QueryStringToKeysSelectors(text)
	for _, selector := range selectors {
		selector.Signal = signal
	}
	fieldKeys, _, err := c.metadataStore.GetKeysMulti(ctx, orgID, selectors)
	if err != nil {
		return nil, err
	}
	now := time.Now()
	query := querybuilder.NewQueryInfo(ctx, orgID, nil, signal, nil, uint64(now.Add(-metadataLookback).UnixNano()), uint64(now.UnixNano()))
	return &visitor{ctx: ctx, query: query, env: env, fieldKeys: fieldKeys}, nil
}

func newInvalidError(code errors.Code, subject string, problems []string) error {
	if len(problems) == 1 {
		return errors.NewInvalidInputf(code, "%s: %s", subject, problems[0])
	}
	return errors.NewInvalidInputf(code, "%s has %d problems", subject, len(problems)).WithAdditional(problems...)
}

// visitor walks a filter's parse tree. A value or a label uses its key
// resolution without a tree.
type visitor struct {
	grammar.BaseFilterQueryVisitor
	ctx       context.Context
	query     qbtypes.QueryInfo
	env       *environment
	fieldKeys map[string][]*telemetrytypes.TelemetryFieldKey
	// position is where the filter term being compiled starts, put before
	// its errors.
	position string
	errors   []string
}

func (v *visitor) visit(tree antlr.ParseTree) any {
	if tree == nil {
		return nil
	}
	return tree.Accept(v)
}

func (v *visitor) VisitQuery(ctx *grammar.QueryContext) any {
	return v.visit(ctx.Expression())
}

func (v *visitor) VisitExpression(ctx *grammar.ExpressionContext) any {
	return v.visit(ctx.OrExpression())
}

func (v *visitor) VisitOrExpression(ctx *grammar.OrExpressionContext) any {
	parts := ctx.AllAndExpression()
	conditions := make([]string, 0, len(parts))
	for _, part := range parts {
		condition, _ := v.visit(part).(string)
		conditions = append(conditions, condition)
	}
	return strings.Join(conditions, " or ")
}

func (v *visitor) VisitAndExpression(ctx *grammar.AndExpressionContext) any {
	parts := ctx.AllUnaryExpression()
	conditions := make([]string, 0, len(parts))
	for _, part := range parts {
		condition, _ := v.visit(part).(string)
		conditions = append(conditions, condition)
	}
	return strings.Join(conditions, " and ")
}

func (v *visitor) VisitUnaryExpression(ctx *grammar.UnaryExpressionContext) any {
	condition, _ := v.visit(ctx.Primary()).(string)
	if ctx.NOT() != nil {
		return "not (" + condition + ")"
	}
	return condition
}

func (v *visitor) VisitPrimary(ctx *grammar.PrimaryContext) any {
	switch {
	case ctx.OrExpression() != nil:
		condition, _ := v.visit(ctx.OrExpression()).(string)
		return "(" + condition + ")"
	case ctx.Comparison() != nil:
		return v.visit(ctx.Comparison())
	}

	v.position = formatPosition(ctx)
	switch {
	case ctx.FunctionCall() != nil:
		v.addError("`%s` is not supported in a derived metric filter", ctx.GetText())
	case ctx.SearchCall() != nil:
		v.addError("search() is not supported in a derived metric filter")
	default:
		v.addError("free text `%s` is not supported in a derived metric filter; compare a field instead", ctx.GetText())
	}
	return ""
}

// VisitComparison matches when any path the key resolves to matches. A
// negative operator renders as not (...) over its positive form, so a span or
// log record without the attribute matches it, as in the explorer.
func (v *visitor) VisitComparison(ctx *grammar.ComparisonContext) any {
	v.position = formatPosition(ctx)
	operator, ok := v.extractOperator(ctx)
	if !ok {
		return ""
	}
	values, ok := v.extractLiterals(ctx)
	if !ok {
		return ""
	}
	key := telemetrytypes.GetFieldKeyFromKeyText(strings.TrimSpace(ctx.Key().GetText()))
	paths, ok := v.resolvePaths(&key, operator, values)
	if !ok {
		return ""
	}

	positive := operator
	if operator.IsNegativeOperator() {
		positive = operator.Inverse()
	}
	conditions := make([]string, 0, len(paths))
	for _, p := range paths {
		condition, ok := v.renderCondition(p, positive, values)
		if !ok {
			return ""
		}
		if !slices.Contains(conditions, condition) {
			conditions = append(conditions, condition)
		}
	}

	joined := strings.Join(conditions, " or ")
	switch {
	case operator.IsNegativeOperator():
		return "not (" + joined + ")"
	case len(conditions) > 1:
		return "(" + joined + ")"
	}
	return joined
}

func (v *visitor) addError(format string, arguments ...any) {
	message := fmt.Sprintf(format, arguments...)
	if v.position != "" {
		message = v.position + ": " + message
	}
	v.errors = append(v.errors, message)
}

func (v *visitor) renderValue(attribute string) (string, bool) {
	key := telemetrytypes.GetFieldKeyFromKeyText(attribute)
	paths, ok := v.resolvePaths(&key, qbtypes.FilterOperatorUnknown, nil)
	if !ok {
		return "", false
	}
	for _, p := range paths[1:] {
		if p.expr != paths[0].expr {
			v.addError("`%s` is ambiguous; qualify it as resource.%s, attribute.%s or the field it names", attribute, key.Name, key.Name)
			return "", false
		}
	}

	switch paths[0].kind {
	case numberPath:
		return paths[0].expr, true
	case dynamicPath:
		if !holdsNumbers(paths) {
			v.addError("`%s` holds true or false, not a number", attribute)
			return "", false
		}
		return "float(" + paths[0].expr + ")", true
	}
	v.addError("`%s` is not a number", attribute)
	return "", false
}

func (v *visitor) qualifyLabel(label string) (string, bool) {
	key := telemetrytypes.GetFieldKeyFromKeyText(label)
	fields, ok := v.resolveFields(&key, qbtypes.FilterOperatorUnknown, nil)
	if !ok {
		return "", false
	}
	for _, field := range fields {
		switch field.FieldContext {
		case telemetrytypes.FieldContextResource, telemetrytypes.FieldContextAttribute:
			return telemetrytypes.TelemetryFieldKeyToText(&telemetrytypes.TelemetryFieldKey{Name: field.Single().Name, FieldContext: field.FieldContext}), true
		}
	}
	v.addError("`%s` is a field of the %s, not an attribute, and cannot be a label", key.Name, v.env.signal.StringValue())
	return "", false
}

func (v *visitor) resolvePaths(key *telemetrytypes.TelemetryFieldKey, operator qbtypes.FilterOperator, values []literal) ([]path, bool) {
	fields, ok := v.resolveFields(key, operator, values)
	if !ok {
		return nil, false
	}
	paths := make([]path, 0, len(fields))
	for _, field := range fields {
		p, ok := v.buildPath(field)
		if !ok {
			v.addError("`%s` is not available to a derived metric", telemetrytypes.TelemetryFieldKeyToText(&telemetrytypes.TelemetryFieldKey{Name: key.Name, FieldContext: key.FieldContext}))
			return nil, false
		}
		p.keyName = key.Name
		paths = append(paths, p)
	}
	return paths, true
}

// resolveFields resolves key as a comparison with operator and values. With
// FilterOperatorUnknown it resolves a value or a label, where a resource
// meaning wins over an attribute one as it does in a filter.
func (v *visitor) resolveFields(key *telemetrytypes.TelemetryFieldKey, operator qbtypes.FilterOperator, values []literal) ([]*telemetrytypes.LogicalField, bool) {
	resolved, err := querybuilder.Resolve(v.ctx, v.query, v.env.storage, key, operator, convertToOperand(values), v.fieldKeys)
	if err != nil {
		v.addError("%s", err.Error())
		return nil, false
	}
	fields := v.dropGuesses(key, resolved)
	if operator == qbtypes.FilterOperatorUnknown {
		fields, _ = querybuilder.ResolveLogicalFields(key, fields)
	}
	if len(fields) == 0 {
		v.addError("key `%s` not found", key.Name)
		return nil, false
	}
	return fields, true
}

// dropGuesses drops the resolver's guesses. A bare key metadata never saw is
// not found unless it names a column every row has, since a stored definition
// cannot warn. A key written as resource.k or attribute.k is taken at its
// word, and k is its whole name.
func (v *visitor) dropGuesses(key *telemetrytypes.TelemetryFieldKey, resolved qbtypes.Resolved) []*telemetrytypes.LogicalField {
	if resolved.Skipped {
		return nil
	}
	if !resolved.FromFallback {
		return resolved.Fields
	}
	fields := make([]*telemetrytypes.LogicalField, 0, len(resolved.Fields))
	for _, field := range resolved.Fields {
		switch key.FieldContext {
		case telemetrytypes.FieldContextUnspecified:
			read, err := v.env.storage.Read(v.ctx, v.query, field.Single())
			if err != nil || read.WhenAbsent != qbtypes.AlwaysPresent {
				continue
			}
		case telemetrytypes.FieldContextResource, telemetrytypes.FieldContextAttribute:
			if field.FieldContext != key.FieldContext || field.Single().Name != key.Name {
				continue
			}
		}
		fields = append(fields, field)
	}
	return fields
}

func (v *visitor) buildPath(field *telemetrytypes.LogicalField) (path, bool) {
	name := field.Single().Name
	switch field.FieldContext {
	case telemetrytypes.FieldContextResource:
		return path{expr: "resource[" + quote(name) + "]", kind: dynamicPath, dataType: field.FieldDataType}, true
	case telemetrytypes.FieldContextAttribute:
		return path{expr: "attributes[" + quote(name) + "]", kind: dynamicPath, dataType: field.FieldDataType}, true
	case telemetrytypes.FieldContextSpan, telemetrytypes.FieldContextLog:
		kind, ok := v.env.fields[name]
		return path{expr: name, kind: kind}, ok
	case telemetrytypes.FieldContextScope:
		// The logger name is the only scope field a log record carries; a scope
		// attribute or a span's scope reaches the collector as neither.
		kind, ok := v.env.fields[name]
		return path{expr: name, kind: kind}, ok && name == "scope_name"
	}
	return path{}, false
}

// renderCondition takes a positive operator; VisitComparison negates.
func (v *visitor) renderCondition(p path, operator qbtypes.FilterOperator, values []literal) (string, bool) {
	switch operator {
	case qbtypes.FilterOperatorEqual:
		read, operands, ok := v.renderOperands(p, values)
		if !ok {
			return "", false
		}
		return read + " == " + operands[0], true
	case qbtypes.FilterOperatorIn:
		read, operands, ok := v.renderOperands(p, values)
		if !ok {
			return "", false
		}
		return read + " in [" + strings.Join(operands, ", ") + "]", true
	case qbtypes.FilterOperatorLessThan:
		return v.renderOrdering(p, "<", values[0])
	case qbtypes.FilterOperatorLessThanOrEq:
		return v.renderOrdering(p, "<=", values[0])
	case qbtypes.FilterOperatorGreaterThan:
		return v.renderOrdering(p, ">", values[0])
	case qbtypes.FilterOperatorGreaterThanOrEq:
		return v.renderOrdering(p, ">=", values[0])
	case qbtypes.FilterOperatorBetween:
		return v.renderBetween(p, values[0], values[1])
	case qbtypes.FilterOperatorExists:
		if p.kind == dynamicPath {
			return p.expr + " != nil", true
		}
		return "true", true
	case qbtypes.FilterOperatorContains:
		return v.renderContains(p, values[0])
	case qbtypes.FilterOperatorLike, qbtypes.FilterOperatorILike:
		return v.renderMatches(p, convertLikeToRegexp(values[0].text, operator == qbtypes.FilterOperatorILike))
	case qbtypes.FilterOperatorRegexp:
		if _, err := regexp.Compile(values[0].text); err != nil {
			v.addError("`%s` is not a valid regular expression: %s", values[0].text, err.Error())
			return "", false
		}
		return v.renderMatches(p, values[0].text)
	}
	v.addError("operator %s is not supported in a derived metric filter", sqlcompiler.OperationName(operator))
	return "", false
}

// renderOperands renders the read and the values of == and in in one type. A
// span or log field compares by its own type. An attribute compares as a
// number or a bool when every value compares as one, and as text otherwise.
func (v *visitor) renderOperands(p path, values []literal) (string, []string, bool) {
	kind := p.kind
	if kind == dynamicPath {
		kind = p.selectAttributeKind(values)
	}

	operands := make([]string, 0, len(values))
	for _, value := range values {
		switch kind {
		case numberPath:
			number, ok := value.toNumber()
			if !ok {
				v.addError("`%s` holds a number; compare it with a number", p.keyName)
				return "", nil, false
			}
			operands = append(operands, renderNumber(number))
		case boolPath:
			boolean, ok := value.toBool()
			if !ok {
				v.addError("`%s` is true or false; compare it with true or false", p.keyName)
				return "", nil, false
			}
			operands = append(operands, strconv.FormatBool(boolean))
		default:
			operands = append(operands, quote(value.text))
		}
	}

	if p.kind == dynamicPath && kind == numberPath {
		return guardNumber(p.expr), operands, true
	}
	return p.expr, operands, true
}

func (v *visitor) renderOrdering(p path, symbol string, value literal) (string, bool) {
	number, ok := value.toNumber()
	if !ok {
		v.addError("`%s %s %s` needs a number to compare with", p.keyName, symbol, value.text)
		return "", false
	}
	switch p.kind {
	case dynamicPath:
		return guardNumber(p.expr) + " " + symbol + " " + renderNumber(number), true
	case numberPath:
		return p.expr + " " + symbol + " " + renderNumber(number), true
	}
	v.addError("`%s` is not a number and cannot be compared with %s", p.keyName, symbol)
	return "", false
}

func (v *visitor) renderBetween(p path, lowValue literal, highValue literal) (string, bool) {
	low, lowOK := lowValue.toNumber()
	high, highOK := highValue.toNumber()
	if !lowOK || !highOK {
		v.addError("BETWEEN on `%s` needs two numbers", p.keyName)
		return "", false
	}
	switch p.kind {
	case dynamicPath:
		read := "float(" + p.expr + ")"
		return p.expr + " != nil and " + read + " >= " + renderNumber(low) + " and " + read + " <= " + renderNumber(high), true
	case numberPath:
		return p.expr + " >= " + renderNumber(low) + " and " + p.expr + " <= " + renderNumber(high), true
	}
	v.addError("`%s` is not a number and cannot be used with BETWEEN", p.keyName)
	return "", false
}

// renderContains ignores case, as the explorer's CONTAINS does.
func (v *visitor) renderContains(p path, value literal) (string, bool) {
	needle := quote(strings.ToLower(value.text))
	switch p.kind {
	case dynamicPath:
		return p.expr + " != nil and lower(" + p.renderTextRead() + ") contains " + needle, true
	case textPath:
		return "lower(" + p.expr + ") contains " + needle, true
	}
	v.addError("`%s` is not text and cannot be searched with CONTAINS", p.keyName)
	return "", false
}

func (v *visitor) renderMatches(p path, pattern string) (string, bool) {
	switch p.kind {
	case dynamicPath:
		return p.expr + " != nil and " + p.renderTextRead() + " matches " + quote(pattern), true
	case textPath:
		return p.expr + " matches " + quote(pattern), true
	}
	v.addError("`%s` is not text and cannot be matched against a pattern", p.keyName)
	return "", false
}

func (v *visitor) extractOperator(ctx *grammar.ComparisonContext) (qbtypes.FilterOperator, bool) {
	var operator qbtypes.FilterOperator
	switch {
	case ctx.EQUALS() != nil:
		operator = qbtypes.FilterOperatorEqual
	case ctx.NOT_EQUALS() != nil, ctx.NEQ() != nil:
		operator = qbtypes.FilterOperatorNotEqual
	case ctx.LT() != nil:
		operator = qbtypes.FilterOperatorLessThan
	case ctx.LE() != nil:
		operator = qbtypes.FilterOperatorLessThanOrEq
	case ctx.GT() != nil:
		operator = qbtypes.FilterOperatorGreaterThan
	case ctx.GE() != nil:
		operator = qbtypes.FilterOperatorGreaterThanOrEq
	case ctx.BETWEEN() != nil:
		operator = qbtypes.FilterOperatorBetween
	case ctx.LIKE() != nil:
		operator = qbtypes.FilterOperatorLike
	case ctx.ILIKE() != nil:
		operator = qbtypes.FilterOperatorILike
	case ctx.CONTAINS() != nil:
		operator = qbtypes.FilterOperatorContains
	case ctx.REGEXP() != nil:
		operator = qbtypes.FilterOperatorRegexp
	case ctx.InClause() != nil:
		operator = qbtypes.FilterOperatorIn
	case ctx.NotInClause() != nil:
		operator = qbtypes.FilterOperatorNotIn
	case ctx.EXISTS() != nil:
		operator = qbtypes.FilterOperatorExists
	default:
		v.addError("unknown operator in `%s`", ctx.GetText())
		return qbtypes.FilterOperatorUnknown, false
	}
	// NOT IN has its own clause; this NOT precedes BETWEEN, LIKE, ILIKE,
	// CONTAINS, REGEXP or EXISTS.
	if ctx.NOT() != nil {
		operator = operator.Inverse()
	}
	return operator, true
}

// extractLiterals relies on the grammar for the count: none for EXISTS, two
// for BETWEEN, at least one for IN and one otherwise.
func (v *visitor) extractLiterals(ctx *grammar.ComparisonContext) ([]literal, bool) {
	valueContexts := ctx.AllValue()
	switch {
	case ctx.InClause() != nil:
		valueContexts = collectClauseValues(ctx.InClause().ValueList(), ctx.InClause().Value())
	case ctx.NotInClause() != nil:
		valueContexts = collectClauseValues(ctx.NotInClause().ValueList(), ctx.NotInClause().Value())
	}

	values := make([]literal, 0, len(valueContexts))
	for _, valueContext := range valueContexts {
		value, ok := v.parseLiteral(valueContext)
		if !ok {
			return nil, false
		}
		values = append(values, value)
	}
	return values, true
}

func (v *visitor) parseLiteral(ctx grammar.IValueContext) (literal, bool) {
	switch {
	case ctx.QUOTED_TEXT() != nil:
		return literal{kind: textLiteral, text: unquote(ctx.QUOTED_TEXT().GetText())}, true
	case ctx.NUMBER() != nil:
		text := ctx.NUMBER().GetText()
		number, err := strconv.ParseFloat(text, 64)
		if err != nil {
			v.addError("`%s` is not a number", text)
			return literal{}, false
		}
		return literal{kind: numberLiteral, text: text, number: number}, true
	case ctx.BOOL() != nil:
		boolean := strings.EqualFold(ctx.BOOL().GetText(), "true")
		return literal{kind: boolLiteral, text: strconv.FormatBool(boolean), boolean: boolean}, true
	}
	return literal{kind: textLiteral, text: ctx.GetText()}, true
}

type path struct {
	// keyName is the key as the filter names it, for errors.
	keyName string
	expr    string
	kind    pathKind
	// dataType is what metadata reports for an attribute. A comparison
	// coerces its operand to it, as the explorer does.
	dataType telemetrytypes.FieldDataType
}

func (p path) selectAttributeKind(values []literal) pathKind {
	numbers, booleans := true, true
	for _, value := range values {
		numbers = numbers && p.comparesAsNumber(value)
		booleans = booleans && p.comparesAsBool(value)
	}
	switch {
	case numbers:
		return numberPath
	case booleans:
		return boolPath
	}
	return textPath
}

// comparesAsNumber reports whether value reads as a number and metadata types
// the attribute as one, or has no type for it and value is written as one.
func (p path) comparesAsNumber(value literal) bool {
	if _, ok := value.toNumber(); !ok {
		return false
	}
	switch p.dataType {
	case telemetrytypes.FieldDataTypeNumber, telemetrytypes.FieldDataTypeInt64, telemetrytypes.FieldDataTypeFloat64:
		return true
	case telemetrytypes.FieldDataTypeUnspecified:
		return value.kind == numberLiteral
	}
	return false
}

func (p path) comparesAsBool(value literal) bool {
	if _, ok := value.toBool(); !ok {
		return false
	}
	switch p.dataType {
	case telemetrytypes.FieldDataTypeBool:
		return true
	case telemetrytypes.FieldDataTypeUnspecified:
		return value.kind == boolLiteral
	}
	return false
}

// renderTextRead reads an attribute as text for CONTAINS, LIKE and REGEXP,
// which fail on a number or a bool.
func (p path) renderTextRead() string {
	if p.dataType == telemetrytypes.FieldDataTypeString || p.dataType == telemetrytypes.FieldDataTypeUnspecified {
		return p.expr
	}
	return "string(" + p.expr + ")"
}

type literalKind int

const (
	textLiteral literalKind = iota
	numberLiteral
	boolLiteral
)

// literal is one value of a comparison. text keeps the spelling the filter
// used, so a number compared with a text field reads as that spelling.
type literal struct {
	kind    literalKind
	text    string
	number  float64
	boolean bool
}

func (value literal) toNumber() (float64, bool) {
	switch value.kind {
	case numberLiteral:
		return value.number, true
	case textLiteral:
		number, err := strconv.ParseFloat(value.text, 64)
		return number, err == nil
	}
	return 0, false
}

func (value literal) toBool() (bool, bool) {
	switch value.kind {
	case boolLiteral:
		return value.boolean, true
	case textLiteral:
		boolean, err := strconv.ParseBool(strings.ToLower(value.text))
		return boolean, err == nil
	}
	return false, false
}

func (value literal) toOperand() any {
	switch value.kind {
	case numberLiteral:
		return value.number
	case boolLiteral:
		return value.boolean
	}
	return value.text
}

// convertToOperand builds the value the resolver narrows a fallback by.
func convertToOperand(values []literal) any {
	switch len(values) {
	case 0:
		return nil
	case 1:
		return values[0].toOperand()
	}
	operands := make([]any, 0, len(values))
	for _, value := range values {
		operands = append(operands, value.toOperand())
	}
	return operands
}

func collectClauseValues(list grammar.IValueListContext, single grammar.IValueContext) []grammar.IValueContext {
	if list != nil {
		return list.AllValue()
	}
	return []grammar.IValueContext{single}
}

func formatPosition(ctx antlr.ParserRuleContext) string {
	start := ctx.GetStart()
	return fmt.Sprintf("%d:%d", start.GetLine(), start.GetColumn())
}

func holdsNumbers(paths []path) bool {
	for _, p := range paths {
		if p.dataType != telemetrytypes.FieldDataTypeBool {
			return true
		}
	}
	return false
}

// guardNumber reads a span or log attribute as a number. The nil check first
// means a missing attribute matches nothing and raises no error.
func guardNumber(read string) string {
	return read + " != nil and float(" + read + ")"
}

// convertLikeToRegexp anchors the pattern, with % as any run and _ as any one
// character. A backslash makes the next character literal, as in ClickHouse.
func convertLikeToRegexp(pattern string, caseInsensitive bool) string {
	var sb strings.Builder
	if caseInsensitive {
		sb.WriteString("(?i)")
	}
	sb.WriteString("^")
	escaped := false
	for _, r := range pattern {
		switch {
		case escaped:
			sb.WriteString(regexp.QuoteMeta(string(r)))
			escaped = false
		case r == '\\':
			escaped = true
		case r == '%':
			sb.WriteString("(?s:.*)")
		case r == '_':
			sb.WriteString("(?s:.)")
		default:
			sb.WriteString(regexp.QuoteMeta(string(r)))
		}
	}
	if escaped {
		sb.WriteString(regexp.QuoteMeta(`\`))
	}
	sb.WriteString("$")
	return sb.String()
}

func quote(text string) string {
	return "'" + exprEscaper.Replace(text) + "'"
}

func renderNumber(number float64) string {
	return strconv.FormatFloat(number, 'f', -1, 64)
}

func unquote(text string) string {
	if len(text) >= 2 {
		text = text[1 : len(text)-1]
	}
	return strings.NewReplacer(`\\`, `\`, `\'`, `'`, `\"`, `"`).Replace(text)
}
