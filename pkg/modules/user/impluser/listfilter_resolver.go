package impluser

import (
	"strings"

	grammar "github.com/SigNoz/signoz/pkg/parser/filterquery/grammar"
	"github.com/SigNoz/signoz/pkg/parser/filterquery/sqlcompiler"
	"github.com/SigNoz/signoz/pkg/types"
	qbtypesv5 "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
	"github.com/SigNoz/signoz/pkg/valuer"
)

type userFieldResolver struct{}

func newUserFieldResolver() sqlcompiler.FieldResolver {
	return userFieldResolver{}
}

func (userFieldResolver) ResolveComparison(visitor *sqlcompiler.Visitor, rawKey string, operation qbtypesv5.FilterOperator, ctx *grammar.ComparisonContext) string {
	key := types.UserListDSLKey{String: valuer.NewString(strings.ToLower(rawKey))}

	allowedOperations, isReserved := types.UserListReservedOps[key]
	if !isReserved {
		visitor.AddError("unknown key %q", rawKey)
		return ""
	}

	if _, allowed := allowedOperations[operation]; !allowed {
		visitor.AddError("operator %s is not allowed for key %q", sqlcompiler.OperationName(operation), key)
		return ""
	}

	switch key {
	case types.UserListDSLKeyName:
		return visitor.BuildStringOperation(visitor.Sb, ctx, operation, "users.display_name", key.StringValue())
	case types.UserListDSLKeyEmail:
		return visitor.BuildStringOperation(visitor.Sb, ctx, operation, "users.email", key.StringValue())
	case types.UserListDSLKeyStatus:
		return visitor.BuildStringOperation(visitor.Sb, ctx, operation, "users.status", key.StringValue())
	case types.UserListDSLKeyCreatedAt:
		return visitor.BuildTimestampComparison(ctx, operation, "users.created_at")
	case types.UserListDSLKeyUpdatedAt:
		return visitor.BuildTimestampComparison(ctx, operation, "users.updated_at")
	}

	visitor.AddError("no handler for reserved key %q", key)
	return ""
}

func (userFieldResolver) ResolveFreeText(visitor *sqlcompiler.Visitor, value string) string {
	return visitor.Sb.Or(
		visitor.BuildFreeTextContains(visitor.Sb, "users.display_name", value),
		visitor.BuildFreeTextContains(visitor.Sb, "users.email", value),
	)
}
