package resourcefilter

import (
	"context"
	"strings"

	"github.com/SigNoz/signoz/pkg/querybuilder"
	qbtypes "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/SigNoz/signoz/pkg/valuer"
	"github.com/huandu/go-sqlbuilder"
)

const fingerprintPredicate = "resource_fingerprint GLOBAL IN (SELECT fingerprint FROM __resource_filter)"

// resourceMapColumn is slower to read than resource_fingerprint is.
const resourceMapColumn = "resources_string"

// rowStorage resolves a filter as the fingerprint sub-query does, and compiles it
// for the telemetry table.
type rowStorage struct {
	*storage
	table qbtypes.Storage
	// unsupported is set by a term that may not select the rows its fingerprints select.
	unsupported bool
}

var _ qbtypes.Storage = (*rowStorage)(nil)

func (s *rowStorage) Compile(ctx context.Context, q qbtypes.QueryInfo, field *telemetrytypes.LogicalField, operator qbtypes.FilterOperator, value any, sb *sqlbuilder.SelectBuilder) (qbtypes.Compiled, error) {
	isEquality := operator == qbtypes.FilterOperatorEqual || operator == qbtypes.FilterOperatorIn
	if !isEquality || !isNonEmptyText(value) || field.FieldDataType != telemetrytypes.FieldDataTypeString || len(field.Members) != 1 {
		s.unsupported = true
		return qbtypes.Compiled{}, nil
	}

	read, err := querybuilder.LogicalRead(ctx, q, s.table, field)
	if err != nil {
		return qbtypes.Compiled{}, err
	}
	if strings.Contains(read.SQL, resourceMapColumn) {
		s.unsupported = true
		return qbtypes.Compiled{}, nil
	}

	return s.table.Compile(ctx, q, field, operator, value, sb)
}

func isNonEmptyText(value any) bool {
	switch v := value.(type) {
	case string:
		return v != ""
	case []any:
		for _, item := range v {
			if !isNonEmptyText(item) {
				return false
			}
		}
		return len(v) > 0
	default:
		return false
	}
}

// AttachTo limits sb, a query on the table that tableStorage reads, to the fingerprints
// the resource part of the query's filter selects, and returns the __resource_filter
// CTE its predicate references. It returns nil when the filter has no resource part.
//
// When the resource columns tell the same rows apart, the long resource_fingerprint
// only picks the granules to read, and is not read itself.
func (r *ResourceFingerprintResolver[T]) AttachTo(
	ctx context.Context,
	orgID valuer.UUID,
	sb *sqlbuilder.SelectBuilder,
	tableStorage qbtypes.Storage,
	query qbtypes.QueryBuilderQuery[T],
	start, end uint64,
	variables map[string]qbtypes.VariableItem,
) (*qbtypes.Statement, error) {
	stmt, keys, err := r.stmtBuilder.build(ctx, orgID, start, end, query, variables)
	if err != nil || stmt == nil {
		return nil, err
	}

	rows := &rowStorage{storage: newStorage(), table: tableStorage}
	opts := r.stmtBuilder.filterOptions(ctx, orgID, start, end, keys, variables)
	opts.Storage = rows
	opts.Builder = sb
	prepared, err := querybuilder.PrepareWhereClause(query.Filter.Expression, opts)
	if err != nil {
		return nil, err
	}

	if rows.unsupported || prepared.IsEmpty() || querybuilder.HasNegation(query.Filter.Expression) {
		sb.Where(fingerprintPredicate)
	} else {
		sb.Where("indexHint("+fingerprintPredicate+")", prepared.Expr)
	}
	return stmt, nil
}
