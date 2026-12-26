package alertmanagertypes

import (
	"testing"

	"github.com/stretchr/testify/assert"
)

func TestPostableRoutePolicy_Validate_Expression(t *testing.T) {
	testCases := []struct {
		name       string
		expression string
		pass       bool
	}{
		{name: "Aliases_Valid", expression: `service.name = "api" AND env IN ["prod"] OR NOT (team CONTAINS "x")`, pass: true},
		{name: "ExprSpelling_Valid", expression: `service.name == "api" && env in ["prod"]`, pass: true},
		{name: "SingleLabel_Valid", expression: `is_critical`, pass: true},
		{name: "StringResult_Invalid", expression: `"critical"`, pass: false},
		{name: "NumberResult_Invalid", expression: `1 + 2`, pass: false},
		{name: "IncompleteExpression_Invalid", expression: `env = "prod" AND`, pass: false},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			policy := &PostableRoutePolicy{
				Name:           "policy",
				Expression:     testCase.expression,
				ExpressionKind: PolicyBasedExpression,
				Channels:       []string{"channel"},
			}

			err := policy.Validate()
			assert.Equal(t, testCase.pass, err == nil, "%v", err)
		})
	}
}
