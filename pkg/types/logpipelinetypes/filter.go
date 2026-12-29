package logpipelinetypes

import (
	"github.com/SigNoz/signoz/pkg/errors"
	"regexp"
	"strings"

	"github.com/antlr4-go/antlr/v4"

	"github.com/SigNoz/signoz/pkg/parser/filterquery"
	grammar "github.com/SigNoz/signoz/pkg/parser/filterquery/grammar"
)

var (
	// Under resource and attribute a dotted key is one key.
	filterFieldPattern = regexp.MustCompile(`^((resource|attribute)(\.[A-Za-z_][A-Za-z0-9_/-]*)+|body(\.[A-Za-z_][A-Za-z0-9_]*)*|severity_text|severity_number)$`)
	filterEscapes      = strings.NewReplacer(`\\`, "", `\'`, "")
)

// validateFilter accepts the subset of the query builder filter syntax that
// pipelines support: `field operator value`, joined by AND, OR and NOT (...).
func validateFilter(filter string) error {
	tree, _, collector := filterquery.Parse(filter)
	if len(collector.Errors) > 0 {
		return errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "filter: %s", collector.Errors[0])
	}

	query, ok := tree.(*grammar.QueryContext)
	if !ok {
		return errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "filter: is not a filter expression")
	}

	return validateFilterOr(query.Expression().OrExpression())
}

func validateFilterOr(expression grammar.IOrExpressionContext) error {
	for _, and := range expression.AllAndExpression() {
		unaries := and.AllUnaryExpression()
		if len(and.AllAND()) != len(unaries)-1 {
			return errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "filter: join conditions with AND or OR")
		}

		for _, unary := range unaries {
			primary := unary.Primary()
			if group := primary.OrExpression(); group != nil {
				if err := validateFilterOr(group); err != nil {
					return err
				}
				continue
			}

			comparison := primary.Comparison()
			if comparison == nil {
				return errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "filter: %q is not a comparison", primary.GetText())
			}
			if unary.NOT() != nil {
				return errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "filter: %s: write NOT (...)", comparison.Key().GetText())
			}
			if err := validateFilterComparison(comparison); err != nil {
				return err
			}
		}
	}

	return nil
}

func validateFilterComparison(comparison grammar.IComparisonContext) error {
	field := comparison.Key().GetText()
	if !filterFieldPattern.MatchString(field) {
		return errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "filter: %s: fields are resource.<key>, attribute.<key>, body, body.<path>, severity_text and severity_number", field)
	}

	values := comparison.AllValue()
	in, notIn := comparison.InClause(), comparison.NotInClause()
	switch {
	case in != nil && in.LBRACK() != nil:
		values = in.ValueList().AllValue()
	case notIn != nil && notIn.LBRACK() != nil:
		values = notIn.ValueList().AllValue()
	case in != nil || notIn != nil:
		return errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "filter: %s: list values in [ ]", field)
	default:
		if operator := unsupportedFilterOperator(comparison); operator != "" {
			return errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "filter: %s: operator %q is not supported", field, operator)
		}
	}

	for _, value := range values {
		if err := validateFilterValue(value); err != nil {
			return errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "filter: %s: %s", field, err.Error())
		}
	}

	return nil
}

// unsupportedFilterOperator returns the operator of comparison as written, if it
// is not supported. The grammar also takes ==, contain and exist.
func unsupportedFilterOperator(comparison grammar.IComparisonContext) string {
	switch {
	case comparison.EQUALS() != nil:
		if operator := comparison.EQUALS().GetText(); operator != "=" {
			return operator
		}
	case comparison.NOT_EQUALS() != nil, comparison.LT() != nil, comparison.LE() != nil, comparison.GT() != nil, comparison.GE() != nil, comparison.REGEXP() != nil:
	case comparison.CONTAINS() != nil:
		if operator := comparison.CONTAINS().GetText(); !strings.EqualFold(operator, "contains") {
			return operator
		}
	case comparison.EXISTS() != nil:
		if operator := comparison.EXISTS().GetText(); !strings.EqualFold(operator, "exists") {
			return operator
		}
	default:
		// The operator is the token after the key.
		return comparison.GetChild(1).(antlr.TerminalNode).GetText()
	}

	return ""
}

func validateFilterValue(value grammar.IValueContext) error {
	switch {
	case value.KEY() != nil:
		return errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "quote the value %s", value.GetText())
	case value.BOOL() != nil && value.GetText() != strings.ToLower(value.GetText()):
		return errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "write %s in lowercase", value.GetText())
	case value.QUOTED_TEXT() != nil && strings.Contains(filterEscapes.Replace(value.GetText()), `\`):
		return errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, `only the escapes \\ and \' are allowed in strings`)
	}

	return nil
}
