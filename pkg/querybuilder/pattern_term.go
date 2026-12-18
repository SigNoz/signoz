package querybuilder

import (
	"strings"

	grammar "github.com/SigNoz/signoz/pkg/parser/filterquery/grammar"
)

// PatternTerm is a pattern() call ANDed at the top level of a filter.
type PatternTerm struct {
	// Call is the call's source text, e.g. pattern('a <*>').
	Call     string
	Patterns []string
	Negated  bool
	// Rest is the filter without the term, "" when nothing else filters.
	Rest string
}

// SplitPatternTerm finds the one pattern() call, plain or under NOT, ANDed at
// the top level of the filter. ok is false when there is none, more than one,
// or the filter doesn't parse.
func SplitPatternTerm(query string) (PatternTerm, bool) {
	if strings.TrimSpace(query) == "" {
		return PatternTerm{}, false
	}
	tree, syntaxErrors := parseFilterQuery(query)
	if len(syntaxErrors) > 0 {
		return PatternTerm{}, false
	}
	expression := tree.(*grammar.QueryContext).Expression()
	if expression == nil || expression.OrExpression() == nil {
		return PatternTerm{}, false
	}
	ands := expression.OrExpression().AllAndExpression()
	if len(ands) != 1 {
		return PatternTerm{}, false
	}

	runes := []rune(query)
	var term PatternTerm
	var found bool
	var rest []string
	for _, unary := range ands[0].AllUnaryExpression() {
		call := unary.Primary().PatternCall()
		if call == nil {
			rest = append(rest, atomSourceText(runes, unary))
			continue
		}
		if found {
			return PatternTerm{}, false
		}
		found = true
		term.Call = atomSourceText(runes, call)
		term.Negated = unary.NOT() != nil
		if valueList := call.ValueList(); valueList != nil {
			for _, param := range valueList.AllValue() {
				pattern, ok := searchParamText(param)
				if !ok {
					return PatternTerm{}, false
				}
				term.Patterns = append(term.Patterns, pattern)
			}
		}
	}
	if !found || len(term.Patterns) == 0 {
		return PatternTerm{}, false
	}
	term.Rest = strings.Join(rest, " AND ")
	return term, true
}
