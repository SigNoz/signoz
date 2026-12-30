package querybuildertypesv5

import (
	"strings"

	"github.com/SigNoz/signoz/pkg/errors"
)

var (
	ErrCodeVariableQueryEmpty                 = errors.MustNewCode("variable_query_empty")
	ErrCodeVariableQueryInvalidTemplate       = errors.MustNewCode("variable_query_invalid_template")
	ErrCodeVariableQueryUnsupportedColumnType = errors.MustNewCode("variable_query_unsupported_column_type")
)

type VariableValuesRequest struct {
	Query     string         `json:"query" required:"true" description:"The ClickHouse SQL statement whose result cells become the variable's values. Other variables written as {{name}}, {{.name}}, [[name]] or $name are substituted before execution."`
	Variables map[string]any `json:"variables,omitempty" description:"The values of the variables the query refers to, keyed by variable name. Each value is a string, number, boolean or a list of these."`
}

type VariableValuesResponse struct {
	VariableValues []any `json:"variableValues" required:"true" nullable:"false"`
}

func (request *VariableValuesRequest) Validate() error {
	if strings.TrimSpace(request.Query) == "" {
		return errors.NewInvalidInputf(ErrCodeVariableQueryEmpty, "query is required")
	}

	return nil
}
