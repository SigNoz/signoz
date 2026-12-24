package impllogspipeline

import (
	"strings"

	grammar "github.com/SigNoz/signoz/pkg/parser/filterquery/grammar"
	"github.com/SigNoz/signoz/pkg/parser/filterquery/sqlcompiler"
	"github.com/SigNoz/signoz/pkg/types/logpipelinetypes"
	qbtypesv5 "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
	"github.com/SigNoz/signoz/pkg/valuer"
)

type logPipelineFieldResolver struct{}

func newLogPipelineFieldResolver() sqlcompiler.FieldResolver {
	return logPipelineFieldResolver{}
}

func (logPipelineFieldResolver) ResolveComparison(visitor *sqlcompiler.Visitor, rawKey string, operation qbtypesv5.FilterOperator, ctx *grammar.ComparisonContext) string {
	key := logpipelinetypes.LogPipelineListDSLKey{String: valuer.NewString(strings.ToLower(rawKey))}

	allowedOperations, isReserved := logpipelinetypes.LogPipelineListReservedOps[key]
	if !isReserved {
		visitor.AddError("unknown key %q", rawKey)
		return ""
	}

	if _, allowed := allowedOperations[operation]; !allowed {
		visitor.AddError("operator %s is not allowed for key %q", sqlcompiler.OperationName(operation), key)
		return ""
	}

	switch key {
	case logpipelinetypes.LogPipelineListDSLKeyName:
		return visitor.BuildStringOperation(visitor.Sb, ctx, operation, "log_pipeline.name", key.StringValue())
	case logpipelinetypes.LogPipelineListDSLKeyDisplayName:
		return visitor.BuildStringOperation(visitor.Sb, ctx, operation, "log_pipeline.display_name", key.StringValue())
	case logpipelinetypes.LogPipelineListDSLKeyState:
		return visitor.BuildStringOperation(visitor.Sb, ctx, operation, "log_pipeline.state", key.StringValue())
	case logpipelinetypes.LogPipelineListDSLKeyCreatedAt:
		return visitor.BuildTimestampComparison(ctx, operation, "log_pipeline.created_at")
	case logpipelinetypes.LogPipelineListDSLKeyUpdatedAt:
		return visitor.BuildTimestampComparison(ctx, operation, "log_pipeline.updated_at")
	}

	visitor.AddError("no handler for reserved key %q", key)
	return ""
}

func (logPipelineFieldResolver) ResolveFreeText(visitor *sqlcompiler.Visitor, value string) string {
	return visitor.Sb.Or(
		visitor.BuildFreeTextContains(visitor.Sb, "log_pipeline.name", value),
		visitor.BuildFreeTextContains(visitor.Sb, "log_pipeline.display_name", value),
	)
}
