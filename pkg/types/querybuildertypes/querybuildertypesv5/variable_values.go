package querybuildertypesv5

import (
	"strings"

	"github.com/SigNoz/signoz/pkg/errors"
)

var notAllowedVariableValuesOperations = []string{
	"alter table",
	"drop table",
	"truncate table",
	"drop database",
	"drop view",
	"drop function",
}

type VariableValuesRequest struct {
	Query     string         `json:"query" required:"true" description:"The ClickHouse SQL statement whose result cells become the variable's values. Other variables written as {{.name}} or $name are substituted before execution."`
	Variables map[string]any `json:"variables,omitempty" description:"The values of the variables the query refers to, keyed by variable name. Each value is a string, number, boolean or a list of these."`
}

type VariableValuesResponse struct {
	VariableValues []any `json:"variableValues" required:"true" nullable:"false"`
}

func (r *VariableValuesRequest) Validate() error {
	query := strings.ToLower(strings.TrimSpace(r.Query))
	if query == "" {
		return errors.NewInvalidInputf(errors.CodeInvalidInput, "query is required")
	}

	for _, operation := range notAllowedVariableValuesOperations {
		if strings.Contains(query, operation) {
			return errors.NewInvalidInputf(errors.CodeInvalidInput, "operation %s is not allowed", operation)
		}
	}

	return nil
}
