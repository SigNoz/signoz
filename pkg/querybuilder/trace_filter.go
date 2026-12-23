package querybuilder

import (
	"slices"

	"github.com/SigNoz/signoz/pkg/errors"
	grammar "github.com/SigNoz/signoz/pkg/parser/filterquery/grammar"
	"github.com/huandu/go-sqlbuilder"
)

// A trace needs one span matching the entire branch and an in-scope span
// matching its resource conditions. Both predicates bind to the same builder.
type TraceFilterBranch struct {
	Resource string
	Span     string
}

// PrepareTraceFilter keeps resource conditions paired with their own OR branch.
// Without OR the fingerprint query already enforces all resource conditions.
func PrepareTraceFilter(query string, opts FilterExprVisitorOpts) (PreparedWhereClause, []TraceFilterBranch, error) {
	opts.SkipResourceFilter = true
	tree, v, err := parseWhereClause(query, opts)
	if err != nil {
		return PreparedWhereClause{}, nil, err
	}
	if v.skipResourceFilter || tree.Expression() == nil {
		clause, err := v.whereClause(v.Visit(tree).(string))
		return clause, nil, err
	}

	branches, err := v.traceAlternatives(tree.Expression().OrExpression(), false)
	if err != nil {
		return PreparedWhereClause{}, nil, err
	}
	predicates := make([]string, 0, len(branches))
	for _, branch := range branches {
		predicates = append(predicates, v.builder.And(branch.Resource, branch.Span))
	}
	clause, err := v.whereClause(v.builder.Or(predicates...))
	if len(branches) == 0 || (len(branches) == 1 && branches[0].Resource == "") {
		return clause, nil, err
	}
	return clause, branches, err
}

// Apply De Morgan's law for NOT groups so each alternative keeps its own
// resource requirements, including in a nested filter such as (A OR B) AND C.
func (v *filterExpressionVisitor) traceAlternatives(group grammar.IOrExpressionContext, negated bool) ([]TraceFilterBranch, error) {
	var branches []TraceFilterBranch
	for _, and := range group.AllAndExpression() {
		var terms []TraceFilterBranch
		for _, unary := range and.AllUnaryExpression() {
			next, err := v.traceTerm(unary.Primary(), negated != (unary.NOT() != nil))
			if err != nil {
				return nil, err
			}
			terms, err = combineTraceBranches(v.builder, terms, next, !negated)
			if err != nil {
				return nil, err
			}
		}
		// As in VisitOrExpression, a disabled branch disables the group.
		if len(terms) == 0 {
			return nil, nil
		}
		var err error
		branches, err = combineTraceBranches(v.builder, branches, terms, negated)
		if err != nil {
			return nil, err
		}
	}
	return branches, nil
}

func (v *filterExpressionVisitor) traceTerm(primary grammar.IPrimaryContext, negated bool) ([]TraceFilterBranch, error) {
	if nested := primary.OrExpression(); nested != nil {
		return v.traceAlternatives(nested, negated)
	}

	// A skipped term may belong to the fingerprint query or be disabled
	// by a dashboard variable. Only the former has an inline predicate.
	v.skipResourceFilter = true
	pred := v.Visit(primary).(string)
	resource := pred == SkipConditionLiteral
	if resource {
		v.skipResourceFilter = false
		pred = v.Visit(primary).(string)
	}
	if slices.Contains(SkippableConditionLiterals, pred) {
		return nil, nil
	}
	if negated {
		pred = v.builder.Not(pred)
	}
	if resource {
		return []TraceFilterBranch{{Resource: pred}}, nil
	}
	return []TraceFilterBranch{{Span: pred}}, nil
}

func combineTraceBranches(sb *sqlbuilder.SelectBuilder, left, right []TraceFilterBranch, and bool) ([]TraceFilterBranch, error) {
	if len(left) == 0 {
		return right, nil
	}
	if len(right) == 0 {
		return left, nil
	}
	if !and {
		// Keep single-context alternatives together, e.g. a list of span names.
		if len(left) == 1 && len(right) == 1 {
			if left[0].Resource == "" && right[0].Resource == "" {
				return []TraceFilterBranch{{Span: sb.Or(left[0].Span, right[0].Span)}}, nil
			}
			if left[0].Span == "" && right[0].Span == "" {
				return []TraceFilterBranch{{Resource: sb.Or(left[0].Resource, right[0].Resource)}}, nil
			}
		}
		return append(left, right...), nil
	}

	// A chain of mixed OR groups can otherwise expand exponentially.
	if len(left) > 1 && len(right) > 1 && len(left)*len(right) > 64 {
		return nil, errors.NewInvalidInputf(errors.CodeInvalidInput, "too many combinations of resource and span filters in OR groups")
	}
	branches := make([]TraceFilterBranch, 0, len(left)*len(right))
	for _, l := range left {
		for _, r := range right {
			branches = append(branches, TraceFilterBranch{
				Resource: sb.And(l.Resource, r.Resource),
				Span:     sb.And(l.Span, r.Span),
			})
		}
	}
	return branches, nil
}
