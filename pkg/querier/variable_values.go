package querier

import (
	"bytes"
	"context"
	"reflect"
	"sort"
	"strings"
	"text/template"
	"time"

	"github.com/SigNoz/signoz/pkg/clickhousesql"
	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/flagger"
	"github.com/SigNoz/signoz/pkg/types/featuretypes"
	qbtypes "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
	"github.com/SigNoz/signoz/pkg/valuer"
)

func (q *querier) QueryVariableValues(ctx context.Context, orgID valuer.UUID, req *qbtypes.VariableValuesRequest) (*qbtypes.VariableValuesResponse, error) {
	query, err := renderVariableValuesQuery(req)
	if err != nil {
		return nil, err
	}

	if q.fl.BooleanOrEmpty(ctx, flagger.FeatureRejectInvalidClickHouseSQL, featuretypes.NewFlaggerEvaluationContext(orgID)) {
		if err := clickhousesql.ErrIfStatementIsNotValid(query); err != nil {
			return nil, err
		}
	} else {
		clickhousesql.LogIfStatementIsNotValid(ctx, q.logger, query)
	}

	rows, err := q.telemetryStore.ClickhouseDB().Query(ctx, query)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	columnTypes := rows.ColumnTypes()
	cells := make([]any, len(columnTypes))
	for i := range columnTypes {
		cells[i] = reflect.New(columnTypes[i].ScanType()).Interface()
	}

	values := make([]any, 0)
	for rows.Next() {
		if err := rows.Scan(cells...); err != nil {
			return nil, err
		}

		for i, cell := range cells {
			switch cell.(type) {
			case *string, *int8, *int16, *int32, *int64, *uint8, *uint16, *uint32, *uint64, *float32, *float64, *time.Time, *bool:
				values = append(values, reflect.ValueOf(cell).Elem().Interface())
			default:
				return nil, errors.NewInvalidInputf(qbtypes.ErrCodeVariableQueryUnsupportedColumnType, "unsupported type %s for column %q", columnTypes[i].DatabaseTypeName(), columnTypes[i].Name())
			}
		}
	}

	if err := rows.Err(); err != nil {
		return nil, err
	}

	return &qbtypes.VariableValuesResponse{VariableValues: values}, nil
}

func renderVariableValuesQuery(req *qbtypes.VariableValuesRequest) (string, error) {
	literals := make(map[string]string, len(req.Variables))
	for name, value := range req.Variables {
		literals[name] = clickhousesql.Literal(value)
	}

	// {{name}} does not parse as a Go template, so it becomes [[name]], which is replaced below.
	query := strings.TrimSpace(req.Query)
	for name := range literals {
		query = strings.ReplaceAll(query, "{{"+name+"}}", "[["+name+"]]")
	}

	tmpl, err := template.New("variable-values").Parse(query)
	if err != nil {
		return "", errors.WrapInvalidInputf(err, qbtypes.ErrCodeVariableQueryInvalidTemplate, "cannot parse variables in query: %s", err.Error())
	}

	var rendered bytes.Buffer
	if err := tmpl.Execute(&rendered, literals); err != nil {
		return "", errors.WrapInvalidInputf(err, qbtypes.ErrCodeVariableQueryInvalidTemplate, "cannot substitute variables in query: %s", err.Error())
	}

	// Longest first, so that $service does not replace the start of $service_name.
	names := make([]string, 0, len(literals))
	for name := range literals {
		names = append(names, name)
	}
	sort.Slice(names, func(i, j int) bool {
		return len(names[i]) > len(names[j])
	})

	query = rendered.String()
	for _, name := range names {
		query = strings.ReplaceAll(query, "[["+name+"]]", literals[name])
		query = strings.ReplaceAll(query, "$"+name, literals[name])
	}

	return query, nil
}
