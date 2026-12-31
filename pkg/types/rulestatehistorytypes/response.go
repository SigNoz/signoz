package rulestatehistorytypes

import (
	"time"

	qbtypes "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
	"github.com/SigNoz/signoz/pkg/types/ruletypes"
)

type GettableRuleStateTimeline struct {
	Items      []GettableRuleStateHistory `json:"items" required:"true"`
	Total      uint64                     `json:"total" required:"true"`
	NextCursor string                     `json:"nextCursor,omitempty"`
}

type GettableRuleStateHistory struct {
	RuleID               string               `json:"ruleId" required:"true"`
	RuleName             string               `json:"ruleName" required:"true"`
	OverallState         ruletypes.AlertState `json:"overallState" required:"true"`
	OverallStateChanged  bool                 `json:"overallStateChanged" required:"true"`
	State                ruletypes.AlertState `json:"state" required:"true"`
	StateChanged         bool                 `json:"stateChanged" required:"true"`
	UnixMilli            int64                `json:"unixMilli" required:"true"`
	Labels               []*qbtypes.Label     `json:"labels" required:"true"`
	Fingerprint          string               `json:"fingerprint" required:"true" description:"The alert's fingerprint, in decimal; a string because it exceeds the integers a JSON number holds exactly."`
	Value                float64              `json:"value" required:"true"`
	RelatedTracesLink    string               `json:"relatedTracesLink,omitempty"`
	RelatedAITracesLink  string               `json:"relatedAITracesLink,omitempty"`
	RelatedLogsLink      string               `json:"relatedLogsLink,omitempty"`
	RelatedAuditLogsLink string               `json:"relatedAuditLogsLink,omitempty"`
}

type GettableRuleAlert struct {
	RuleID               string                         `json:"ruleId" required:"true"`
	RuleName             string                         `json:"ruleName" required:"true"`
	Fingerprint          string                         `json:"fingerprint" required:"true" description:"The fingerprint rule state history entries carry, in decimal; a string because it exceeds the integers a JSON number holds exactly."`
	Labels               []*qbtypes.Label               `json:"labels" required:"true"`
	State                ruletypes.AlertState           `json:"state" required:"true" description:"The state the firing is in now; inactive once it resolved."`
	FiredAt              int64                          `json:"firedAt" required:"true" description:"When the alert fired, in unix milliseconds."`
	ResolvedAt           int64                          `json:"resolvedAt" required:"true" description:"When the alert resolved, in unix milliseconds; 0 while it has not."`
	Value                float64                        `json:"value" required:"true" description:"The value the rule saw when the alert fired."`
	WindowStart          int64                          `json:"windowStart" required:"true" description:"Start of the window the rule queried when the alert fired, in unix milliseconds; 0 when the rule was saved after it fired."`
	WindowEnd            int64                          `json:"windowEnd" required:"true" description:"End of the window the rule queried when the alert fired, in unix milliseconds; 0 when the rule was saved after it fired."`
	StateChanges         []GettableRuleAlertStateChange `json:"stateChanges" required:"true" description:"Every state the firing has been in, oldest first, starting with the one it fired in."`
	RelatedTracesLink    string                         `json:"relatedTracesLink,omitempty"`
	RelatedAITracesLink  string                         `json:"relatedAITracesLink,omitempty"`
	RelatedLogsLink      string                         `json:"relatedLogsLink,omitempty"`
	RelatedAuditLogsLink string                         `json:"relatedAuditLogsLink,omitempty"`
}

func (a *GettableRuleAlert) SetQueryWindow(start, end time.Time, ruleUpdatedAt time.Time) {
	// a rule saved after the alert fired may no longer query the window it fired on
	if a.FiredAt < ruleUpdatedAt.UnixMilli() {
		return
	}
	a.WindowStart, a.WindowEnd = start.UnixMilli(), end.UnixMilli()
}

func (a *GettableRuleAlert) SetRelatedLinks(links RelatedLinks) {
	a.RelatedTracesLink = links.RelatedTracesLink
	a.RelatedAITracesLink = links.RelatedAITracesLink
	a.RelatedLogsLink = links.RelatedLogsLink
	a.RelatedAuditLogsLink = links.RelatedAuditLogsLink
}

type GettableRuleAlertStateChange struct {
	State     ruletypes.AlertState `json:"state" required:"true"`
	UnixMilli int64                `json:"unixMilli" required:"true"`
	Value     float64              `json:"value" required:"true"`
}

type GettableRuleStateHistoryContributor struct {
	Fingerprint          string           `json:"fingerprint" required:"true" description:"The alert's fingerprint, in decimal; a string because it exceeds the integers a JSON number holds exactly."`
	Labels               []*qbtypes.Label `json:"labels" required:"true"`
	Count                uint64           `json:"count" required:"true"`
	RelatedTracesLink    string           `json:"relatedTracesLink,omitempty"`
	RelatedAITracesLink  string           `json:"relatedAITracesLink,omitempty"`
	RelatedLogsLink      string           `json:"relatedLogsLink,omitempty"`
	RelatedAuditLogsLink string           `json:"relatedAuditLogsLink,omitempty"`
}

type GettableRuleStateWindow struct {
	State ruletypes.AlertState `json:"state" ch:"state" required:"true"`
	Start int64                `json:"start" ch:"start" required:"true"`
	End   int64                `json:"end" ch:"end" required:"true"`
}

type GettableRuleStateHistoryStats struct {
	TotalCurrentTriggers           uint64              `json:"totalCurrentTriggers" required:"true"`
	TotalPastTriggers              uint64              `json:"totalPastTriggers" required:"true"`
	CurrentTriggersSeries          *qbtypes.TimeSeries `json:"currentTriggersSeries" required:"true" nullable:"true"`
	PastTriggersSeries             *qbtypes.TimeSeries `json:"pastTriggersSeries" required:"true" nullable:"true"`
	CurrentAvgResolutionTime       float64             `json:"currentAvgResolutionTime" required:"true"`
	PastAvgResolutionTime          float64             `json:"pastAvgResolutionTime" required:"true"`
	CurrentAvgResolutionTimeSeries *qbtypes.TimeSeries `json:"currentAvgResolutionTimeSeries" required:"true" nullable:"true"`
	PastAvgResolutionTimeSeries    *qbtypes.TimeSeries `json:"pastAvgResolutionTimeSeries" required:"true" nullable:"true"`
}
