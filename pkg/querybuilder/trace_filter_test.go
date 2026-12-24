package querybuilder

import (
	"strings"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestPrepareTraceFilter(t *testing.T) {
	testCases := []struct {
		name     string
		filter   string
		branches []TraceFilterBranch
		empty    bool
	}{
		{
			name:   "ResourceAndSpan_UsesFingerprint",
			filter: "x = 'ingress' AND a = 'http'",
		},
		{
			name:   "SpanOnly_OnePredicate",
			filter: "a = 'http' OR b = 'llm'",
		},
		{
			name:   "MixedOr_IndependentBranches",
			filter: "x = 'ingress' OR a = 'http'",
			branches: []TraceFilterBranch{
				{Resource: "x_cond"},
				{Span: "a_cond"},
			},
		},
		{
			name:   "NestedOr_SameSpan",
			filter: "(x = 'ingress' OR a = 'http') AND b = 'llm'",
			branches: []TraceFilterBranch{
				{Resource: "(x_cond)", Span: "(b_cond)"},
				{Span: "(a_cond AND b_cond)"},
			},
		},
		{
			name:   "ResourceOr_AndSpan_PairsEachResource",
			filter: "(x = 'ingress' OR y = 'gateway') AND a = 'http'",
			branches: []TraceFilterBranch{
				{Resource: "(x_cond)", Span: "(a_cond)"},
				{Resource: "(y_cond)", Span: "(a_cond)"},
			},
		},
		{
			name:   "NegatedGroup_IndependentBranches",
			filter: "NOT (x = 'ingress' AND a = 'http') OR b = 'llm'",
			branches: []TraceFilterBranch{
				{Resource: "NOT (x_cond)"},
				{Span: "NOT (a_cond)"},
				{Span: "b_cond"},
			},
		},
		{
			name:   "AllVariable_DisablesOr",
			filter: "a = 'http' OR x IN $service",
			empty:  true,
		},
	}
	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			_, opts := visitComparisonOpts(t)
			clause, branches, err := PrepareTraceFilter(testCase.filter, opts)
			require.NoError(t, err)
			assert.Equal(t, testCase.empty, clause.IsEmpty())
			assert.Equal(t, testCase.branches, branches)
		})
	}
}

func TestPrepareTraceFilter_BoundsMixedOrExpansion(t *testing.T) {
	_, opts := visitComparisonOpts(t)
	filter := strings.Repeat("(x = 'agent' OR a = 'http') AND ", 6) + "(y = 'gateway' OR b = 'llm')"
	_, _, err := PrepareTraceFilter(filter, opts)
	require.ErrorContains(t, err, "too many combinations")
}
