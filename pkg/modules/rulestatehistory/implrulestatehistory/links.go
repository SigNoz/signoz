package implrulestatehistory

import (
	"context"
	"encoding/json"
	"log/slog"
	"time"

	"github.com/SigNoz/signoz/pkg/contextlinks"
	"github.com/SigNoz/signoz/pkg/errors"
	qbtypes "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
	"github.com/SigNoz/signoz/pkg/types/rulestatehistorytypes"
	"github.com/SigNoz/signoz/pkg/types/ruletypes"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

// relatedLinkBuilder builds logs/traces explorer links that carry the rule's
// filter and the entry's labels, so a history entry can be opened in the
// explorer with the context that produced it.
type relatedLinkBuilder struct {
	alertType  ruletypes.AlertType
	signal     telemetrytypes.Signal
	evaluation ruletypes.Evaluation
	evalDelay  time.Duration
	condition  *ruletypes.RuleCondition
	logger     *slog.Logger
}

// relatedLinkBuilderForRule returns nil when the rule cannot be loaded or is
// not a logs/traces rule; callers then leave the links empty.
func (m *module) relatedLinkBuilderForRule(ctx context.Context, orgID valuer.UUID, ruleID string) *relatedLinkBuilder {
	id, err := valuer.NewUUID(ruleID)
	if err != nil {
		return nil
	}

	storableRule, err := m.ruleStore.GetStoredRule(ctx, orgID, id)
	if err != nil {
		return nil
	}

	rule := ruletypes.PostableRule{}
	if err := json.Unmarshal([]byte(storableRule.Data), &rule); err != nil {
		return nil
	}

	return m.prepareRelatedLinkBuilder(ruleID, &rule)
}

// prepareRelatedLinkBuilder returns nil when the rule is not a logs/traces rule
// or has no evaluation.
func (m *module) prepareRelatedLinkBuilder(ruleID string, rule *ruletypes.PostableRule) *relatedLinkBuilder {
	signal, ok := relatedLinkSignal(rule.AlertType)
	if !ok {
		return nil
	}
	if rule.RuleCondition == nil || rule.RuleCondition.CompositeQuery == nil {
		return nil
	}

	builder := &relatedLinkBuilder{alertType: rule.AlertType, signal: signal, evalDelay: m.evalDelay, condition: rule.RuleCondition, logger: m.logger.With(slog.String("rule.id", ruleID))}
	if rule.Evaluation != nil {
		if evaluation, err := rule.Evaluation.GetEvaluation(); err == nil {
			builder.evaluation = evaluation
		}
	}
	if builder.evaluation == nil {
		return nil
	}

	return builder
}

// queryWindow returns the range the rule evaluated when it recorded a state
// change at unixMilli.
func (b *relatedLinkBuilder) queryWindow(unixMilli int64) (time.Time, time.Time) {
	return ruletypes.ComputeQueryWindow(b.evaluation, b.evalDelay, time.UnixMilli(unixMilli))
}

// links returns the explorer query params for the given entry labels and time
// range.
func (b *relatedLinkBuilder) links(ctx context.Context, labels rulestatehistorytypes.LabelsString, start, end time.Time) rulestatehistorytypes.RelatedLinks {
	lbls := map[string]string{}
	if err := json.Unmarshal([]byte(labels), &lbls); err != nil {
		return rulestatehistorytypes.RelatedLinks{}
	}

	// links are still built from the labels alone when the rule has no builder
	// query for the signal (e.g. ClickHouse SQL alerts)
	whereClause, source, _, err := contextlinks.PrepareRuleFilterExpression(b.condition, b.signal, lbls)
	if err != nil {
		b.logger.ErrorContext(ctx, "failed to prepare the filter for related links", errors.Attr(err))
		return rulestatehistorytypes.RelatedLinks{}
	}

	switch b.alertType {
	case ruletypes.AlertTypeLogs:
		encoded := contextlinks.PrepareParamsForLogsV5(start, end, whereClause, source).Encode()
		if source == telemetrytypes.SourceAudit {
			return rulestatehistorytypes.RelatedLinks{RelatedAuditLogsLink: encoded}
		}
		return rulestatehistorytypes.RelatedLinks{RelatedLogsLink: encoded}
	case ruletypes.AlertTypeTraces:
		return rulestatehistorytypes.RelatedLinks{RelatedTracesLink: contextlinks.PrepareParamsForTracesV5(start, end, whereClause, qbtypes.QueryTypeBuilder).Encode()}
	case ruletypes.AlertTypeAITraces:
		return rulestatehistorytypes.RelatedLinks{RelatedAITracesLink: contextlinks.PrepareParamsForTracesV5(start, end, whereClause, qbtypes.QueryTypeBuilderAI).Encode()}
	}
	return rulestatehistorytypes.RelatedLinks{}
}

// relatedLinkSignal returns the explorer signal that related links open for
// the alert type, or ok=false when the alert type has none (e.g. metrics).
func relatedLinkSignal(alertType ruletypes.AlertType) (telemetrytypes.Signal, bool) {
	switch alertType {
	case ruletypes.AlertTypeLogs:
		return telemetrytypes.SignalLogs, true
	case ruletypes.AlertTypeTraces, ruletypes.AlertTypeAITraces:
		return telemetrytypes.SignalTraces, true
	}
	return telemetrytypes.SignalUnspecified, false
}
