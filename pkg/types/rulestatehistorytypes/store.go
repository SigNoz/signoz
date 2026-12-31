package rulestatehistorytypes

import (
	"context"
	"database/sql/driver"
	"encoding/json"
	"sort"
	"strconv"
	"strings"

	"github.com/SigNoz/signoz/pkg/errors"
	qbtypes "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
	"github.com/SigNoz/signoz/pkg/types/ruletypes"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

type LabelsString string

func (l *LabelsString) Scan(src any) error {
	switch data := src.(type) {
	case nil:
		*l = ""
	case string:
		*l = LabelsString(data)
	case []byte:
		*l = LabelsString(string(data))
	default:
		return errors.NewInvalidInputf(errors.CodeInvalidInput, "unsupported labels type")
	}
	return nil
}

func (l LabelsString) Value() (driver.Value, error) {
	return string(l), nil
}

func (l LabelsString) ToQBLabels() []*qbtypes.Label {
	if strings.TrimSpace(string(l)) == "" {
		return []*qbtypes.Label{}
	}

	labelsMap := map[string]any{}
	if err := json.Unmarshal([]byte(l), &labelsMap); err != nil {
		return []*qbtypes.Label{}
	}

	keys := make([]string, 0, len(labelsMap))
	for key := range labelsMap {
		keys = append(keys, key)
	}
	sort.Strings(keys)

	labels := make([]*qbtypes.Label, 0, len(keys))
	for _, key := range keys {
		labels = append(labels, &qbtypes.Label{
			Key: telemetrytypes.TelemetryFieldKey{
				Name: key,
			},
			Value: labelsMap[key],
		})
	}

	return labels
}

type RuleStateHistory struct {
	RuleID   string `ch:"rule_id"`
	RuleName string `ch:"rule_name"`

	OverallState        ruletypes.AlertState `ch:"overall_state"`
	OverallStateChanged bool                 `ch:"overall_state_changed"`

	State        ruletypes.AlertState `ch:"state"`
	StateChanged bool                 `ch:"state_changed"`
	UnixMilli    int64                `ch:"unix_milli"`
	Labels       LabelsString         `ch:"labels"`
	Fingerprint  uint64               `ch:"fingerprint"`
	Value        float64              `ch:"value"`

	RelatedLinks
}

func (h RuleStateHistory) ToGettableRuleStateHistory() GettableRuleStateHistory {
	return GettableRuleStateHistory{
		RuleID:               h.RuleID,
		RuleName:             h.RuleName,
		OverallState:         h.OverallState,
		OverallStateChanged:  h.OverallStateChanged,
		State:                h.State,
		StateChanged:         h.StateChanged,
		UnixMilli:            h.UnixMilli,
		Labels:               h.Labels.ToQBLabels(),
		Fingerprint:          strconv.FormatUint(h.Fingerprint, 10),
		Value:                h.Value,
		RelatedTracesLink:    h.RelatedTracesLink,
		RelatedAITracesLink:  h.RelatedAITracesLink,
		RelatedLogsLink:      h.RelatedLogsLink,
		RelatedAuditLogsLink: h.RelatedAuditLogsLink,
	}
}

// RuleAlertEntries are one firing's entries, oldest first: the entry it fired
// on, then every state change up to the entry that resolved it.
type RuleAlertEntries []RuleStateHistory

func (entries RuleAlertEntries) ToGettableRuleAlert(firedAt int64) (*GettableRuleAlert, error) {
	// the entries start after the last resolution at or before firedAt, so a first entry after firedAt belongs to a later firing
	if len(entries) == 0 || entries[0].UnixMilli > firedAt {
		return nil, errors.NewNotFoundf(errors.CodeNotFound, "no alert was firing at %d", firedAt)
	}

	fired := entries[0]
	last := entries[len(entries)-1]
	stateChanges := make([]GettableRuleAlertStateChange, 0, len(entries))
	for _, entry := range entries {
		stateChanges = append(stateChanges, GettableRuleAlertStateChange{State: entry.State, UnixMilli: entry.UnixMilli, Value: entry.Value})
	}

	alert := &GettableRuleAlert{
		RuleID:       fired.RuleID,
		RuleName:     fired.RuleName,
		Fingerprint:  strconv.FormatUint(fired.Fingerprint, 10),
		Labels:       fired.Labels.ToQBLabels(),
		State:        last.State,
		FiredAt:      fired.UnixMilli,
		Value:        fired.Value,
		StateChanges: stateChanges,
	}
	if last.State == ruletypes.StateInactive {
		alert.ResolvedAt = last.UnixMilli
	}
	return alert, nil
}

type RuleStateHistoryContributor struct {
	Fingerprint uint64       `ch:"fingerprint"`
	Labels      LabelsString `ch:"labels"`
	Count       uint64       `ch:"count"`

	RelatedLinks
}

func (c RuleStateHistoryContributor) ToGettableRuleStateHistoryContributor() GettableRuleStateHistoryContributor {
	return GettableRuleStateHistoryContributor{
		Fingerprint:          strconv.FormatUint(c.Fingerprint, 10),
		Labels:               c.Labels.ToQBLabels(),
		Count:                c.Count,
		RelatedTracesLink:    c.RelatedTracesLink,
		RelatedAITracesLink:  c.RelatedAITracesLink,
		RelatedLogsLink:      c.RelatedLogsLink,
		RelatedAuditLogsLink: c.RelatedAuditLogsLink,
	}
}

// RelatedLinks holds the encoded explorer query params for a history entry;
// at most one field is non-empty.
type RelatedLinks struct {
	RelatedTracesLink    string
	RelatedAITracesLink  string
	RelatedLogsLink      string
	RelatedAuditLogsLink string
}

type Store interface {
	AddRuleStateHistory(ctx context.Context, entries []RuleStateHistory) error
	GetLastSavedRuleStateHistory(ctx context.Context, ruleID string) ([]RuleStateHistory, error)
	ReadRuleStateHistoryByRuleID(ctx context.Context, orgID valuer.UUID, ruleID string, query *Query) ([]RuleStateHistory, uint64, error)
	// ReadRuleAlertEntries returns the alert's entries after its last resolution at or before firedAt, up to and including its first resolution after it.
	ReadRuleAlertEntries(ctx context.Context, ruleID string, fingerprint uint64, firedAt int64) (RuleAlertEntries, error)
	ReadRuleStateHistoryFilterKeysByRuleID(ctx context.Context, orgID valuer.UUID, ruleID string, query *Query, search string, limit int64) (*telemetrytypes.GettableFieldKeys, error)
	ReadRuleStateHistoryFilterValuesByRuleID(ctx context.Context, orgID valuer.UUID, ruleID string, key string, query *Query, search string, limit int64) (*telemetrytypes.GettableFieldValues, error)
	ReadRuleStateHistoryTopContributorsByRuleID(ctx context.Context, orgID valuer.UUID, ruleID string, query *Query) ([]RuleStateHistoryContributor, error)
	GetOverallStateTransitions(ctx context.Context, ruleID string, query *Query) ([]GettableRuleStateWindow, error)
	GetTotalTriggers(ctx context.Context, ruleID string, query *Query) (uint64, error)
	GetTriggersByInterval(ctx context.Context, ruleID string, query *Query) (*qbtypes.TimeSeries, error)
	GetAvgResolutionTime(ctx context.Context, ruleID string, query *Query) (float64, error)
	GetAvgResolutionTimeByInterval(ctx context.Context, ruleID string, query *Query) (*qbtypes.TimeSeries, error)
}
