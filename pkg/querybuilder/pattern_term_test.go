package querybuilder

import (
	"testing"

	"github.com/stretchr/testify/assert"
)

func TestSplitPatternTerm(t *testing.T) {
	testCases := []struct {
		name  string
		query string
		want  PatternTerm
		ok    bool
	}{
		{
			name:  "PatternAlone",
			query: "pattern('auth <*>')",
			want:  PatternTerm{Call: "pattern('auth <*>')", Patterns: []string{"auth <*>"}},
			ok:    true,
		},
		{
			name:  "NegatedWithRest_KeepsRestText",
			query: "service.name = 'cart' AND NOT pattern('a <*>', 'b') severity_text IN ('ERROR', 'WARN')",
			want: PatternTerm{
				Call:     "pattern('a <*>', 'b')",
				Patterns: []string{"a <*>", "b"},
				Negated:  true,
				Rest:     "service.name = 'cart' AND severity_text IN ('ERROR', 'WARN')",
			},
			ok: true,
		},
		{
			name:  "OrGroupInRest_KeepsParens",
			query: "(service.name = 'x' OR service.name = 'y') AND pattern('c')",
			want:  PatternTerm{Call: "pattern('c')", Patterns: []string{"c"}, Rest: "(service.name = 'x' OR service.name = 'y')"},
			ok:    true,
		},
		{name: "PatternInsideOr_NotSplit", query: "pattern('a') OR service.name = 'x'"},
		{name: "PatternInsideParens_NotSplit", query: "NOT (pattern('a') AND service.name = 'x')"},
		{name: "TwoPatterns_NotSplit", query: "pattern('a') AND NOT pattern('b')"},
		{name: "NoPattern_NotSplit", query: "service.name = 'x'"},
		{name: "Empty_NotSplit", query: ""},
	}
	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			got, ok := SplitPatternTerm(testCase.query)
			assert.Equal(t, testCase.ok, ok)
			if testCase.ok {
				assert.Equal(t, testCase.want, got)
			}
		})
	}
}
