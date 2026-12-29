package implauthclient

import (
	"strings"

	grammar "github.com/SigNoz/signoz/pkg/parser/filterquery/grammar"
	"github.com/SigNoz/signoz/pkg/parser/filterquery/sqlcompiler"
	"github.com/SigNoz/signoz/pkg/types/authtypes"
	qbtypesv5 "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
	"github.com/SigNoz/signoz/pkg/valuer"
)

type authClientFieldResolver struct{}

func newAuthClientFieldResolver() sqlcompiler.FieldResolver {
	return authClientFieldResolver{}
}

func (authClientFieldResolver) ResolveComparison(visitor *sqlcompiler.Visitor, rawKey string, operation qbtypesv5.FilterOperator, ctx *grammar.ComparisonContext) string {
	key := authtypes.AuthClientListDSLKey{String: valuer.NewString(strings.ToLower(rawKey))}

	allowedOperations, isReserved := authtypes.AuthClientListReservedOps[key]
	if !isReserved {
		visitor.AddError("unknown key %q", rawKey)
		return ""
	}

	if _, allowed := allowedOperations[operation]; !allowed {
		visitor.AddError("operator %s is not allowed for key %q", sqlcompiler.OperationName(operation), key)
		return ""
	}

	switch key {
	case authtypes.AuthClientListDSLKeyName:
		return visitor.BuildStringOperation(visitor.Sb, ctx, operation, "auth_client.name", key.StringValue())
	case authtypes.AuthClientListDSLKeyDisplayName:
		return visitor.BuildStringOperation(visitor.Sb, ctx, operation, "auth_client.display_name", key.StringValue())
	case authtypes.AuthClientListDSLKeyType:
		return visitor.BuildStringOperation(visitor.Sb, ctx, operation, "auth_client.type", key.StringValue())
	case authtypes.AuthClientListDSLKeyEnabled:
		return visitor.BuildBoolComparison(ctx, operation, "auth_client.enabled")
	case authtypes.AuthClientListDSLKeyCreatedAt:
		return visitor.BuildTimestampComparison(ctx, operation, "auth_client.created_at")
	case authtypes.AuthClientListDSLKeyUpdatedAt:
		return visitor.BuildTimestampComparison(ctx, operation, "auth_client.updated_at")
	}

	visitor.AddError("no handler for reserved key %q", key)
	return ""
}

func (authClientFieldResolver) ResolveFreeText(visitor *sqlcompiler.Visitor, value string) string {
	return visitor.Sb.Or(
		visitor.BuildFreeTextContains(visitor.Sb, "auth_client.name", value),
		visitor.BuildFreeTextContains(visitor.Sb, "auth_client.display_name", value),
	)
}
