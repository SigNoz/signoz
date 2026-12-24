package implrulestatehistory

import (
	"context"
	"log/slog"
	"math"
	"time"

	"github.com/SigNoz/signoz/pkg/modules/rulestatehistory"
	"github.com/SigNoz/signoz/pkg/types/rulestatehistorytypes"
	"github.com/SigNoz/signoz/pkg/types/ruletypes"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

type module struct {
	store     rulestatehistorytypes.Store
	ruleStore ruletypes.RuleStore
	evalDelay time.Duration
	logger    *slog.Logger
}

func NewModule(store rulestatehistorytypes.Store, ruleStore ruletypes.RuleStore, evalDelay time.Duration, logger *slog.Logger) rulestatehistory.Module {
	return &module{store: store, ruleStore: ruleStore, evalDelay: evalDelay, logger: logger}
}

func (m *module) GetLastSavedRuleStateHistory(ctx context.Context, ruleID string) ([]rulestatehistorytypes.RuleStateHistory, error) {
	return m.store.GetLastSavedRuleStateHistory(ctx, ruleID)
}

func (m *module) GetHistoryTimeline(ctx context.Context, orgID valuer.UUID, ruleID string, query rulestatehistorytypes.Query) ([]rulestatehistorytypes.RuleStateHistory, uint64, error) {
	items, total, err := m.store.ReadRuleStateHistoryByRuleID(ctx, orgID, ruleID, &query)
	if err != nil {
		return nil, 0, err
	}

	if builder := m.relatedLinkBuilderForRule(ctx, orgID, ruleID); builder != nil {
		for idx := range items {
			start, end := builder.queryWindow(items[idx].UnixMilli)
			items[idx].RelatedLinks = builder.links(ctx, items[idx].Labels, start, end)
		}
	}

	return items, total, nil
}

func (m *module) GetRuleAlert(ctx context.Context, orgID valuer.UUID, ruleID string, fingerprint uint64, firedAt int64) (*rulestatehistorytypes.GettableRuleAlert, error) {
	entries, err := m.store.ReadRuleAlertEntries(ctx, ruleID, fingerprint, firedAt)
	if err != nil {
		return nil, err
	}
	alert, err := entries.ToGettableRuleAlert(firedAt)
	if err != nil {
		return nil, err
	}

	id, err := valuer.NewUUID(ruleID)
	if err != nil {
		return nil, err
	}
	storableRule, err := m.ruleStore.GetStoredRule(ctx, orgID, id)
	if err != nil {
		return nil, err
	}
	rule, err := storableRule.ToPostableRule()
	if err != nil {
		return nil, err
	}
	evaluation, err := rule.Evaluation.GetEvaluation()
	if err != nil {
		return nil, err
	}

	start, end := ruletypes.ComputeQueryWindow(evaluation, m.evalDelay, time.UnixMilli(alert.FiredAt))
	alert.SetQueryWindow(start, end, storableRule.UpdatedAt)

	builder := m.prepareRelatedLinkBuilder(ruleID, rule)
	if builder == nil {
		return alert, nil
	}
	// the alert was found, so its first entry is the one it fired on
	alert.SetRelatedLinks(builder.links(ctx, entries[0].Labels, start, end))

	return alert, nil
}

func (m *module) GetHistoryFilterKeys(ctx context.Context, orgID valuer.UUID, ruleID string, query rulestatehistorytypes.Query, search string, limit int64) (*telemetrytypes.GettableFieldKeys, error) {
	return m.store.ReadRuleStateHistoryFilterKeysByRuleID(ctx, orgID, ruleID, &query, search, limit)
}

func (m *module) GetHistoryFilterValues(ctx context.Context, orgID valuer.UUID, ruleID string, key string, query rulestatehistorytypes.Query, search string, limit int64) (*telemetrytypes.GettableFieldValues, error) {
	return m.store.ReadRuleStateHistoryFilterValuesByRuleID(ctx, orgID, ruleID, key, &query, search, limit)
}

func (m *module) GetHistoryContributors(ctx context.Context, orgID valuer.UUID, ruleID string, query rulestatehistorytypes.Query) ([]rulestatehistorytypes.RuleStateHistoryContributor, error) {
	contributors, err := m.store.ReadRuleStateHistoryTopContributorsByRuleID(ctx, orgID, ruleID, &query)
	if err != nil {
		return nil, err
	}

	if builder := m.relatedLinkBuilderForRule(ctx, orgID, ruleID); builder != nil {
		// contributor counts aggregate the whole selected range, so the links
		// span it too instead of a single evaluation window
		start, end := time.UnixMilli(query.Start), time.UnixMilli(query.End)
		for idx := range contributors {
			contributors[idx].RelatedLinks = builder.links(ctx, contributors[idx].Labels, start, end)
		}
	}

	return contributors, nil
}

func (m *module) GetHistoryOverallStatus(ctx context.Context, ruleID string, query rulestatehistorytypes.Query) ([]rulestatehistorytypes.GettableRuleStateWindow, error) {
	return m.store.GetOverallStateTransitions(ctx, ruleID, &query)
}

func (m *module) GetHistoryStats(ctx context.Context, ruleID string, params rulestatehistorytypes.Query) (rulestatehistorytypes.GettableRuleStateHistoryStats, error) {
	totalCurrentTriggers, err := m.store.GetTotalTriggers(ctx, ruleID, &params)
	if err != nil {
		return rulestatehistorytypes.GettableRuleStateHistoryStats{}, err
	}
	currentTriggersSeries, err := m.store.GetTriggersByInterval(ctx, ruleID, &params)
	if err != nil {
		return rulestatehistorytypes.GettableRuleStateHistoryStats{}, err
	}
	currentAvgResolutionTime, err := m.store.GetAvgResolutionTime(ctx, ruleID, &params)
	if err != nil {
		return rulestatehistorytypes.GettableRuleStateHistoryStats{}, err
	}
	currentAvgResolutionTimeSeries, err := m.store.GetAvgResolutionTimeByInterval(ctx, ruleID, &params)
	if err != nil {
		return rulestatehistorytypes.GettableRuleStateHistoryStats{}, err
	}

	if params.End-params.Start >= 86400000 {
		days := int64(math.Ceil(float64(params.End-params.Start) / 86400000))
		params.Start -= days * 86400000
		params.End -= days * 86400000
	} else {
		params.Start -= 86400000
		params.End -= 86400000
	}

	totalPastTriggers, err := m.store.GetTotalTriggers(ctx, ruleID, &params)
	if err != nil {
		return rulestatehistorytypes.GettableRuleStateHistoryStats{}, err
	}
	pastTriggersSeries, err := m.store.GetTriggersByInterval(ctx, ruleID, &params)
	if err != nil {
		return rulestatehistorytypes.GettableRuleStateHistoryStats{}, err
	}
	pastAvgResolutionTime, err := m.store.GetAvgResolutionTime(ctx, ruleID, &params)
	if err != nil {
		return rulestatehistorytypes.GettableRuleStateHistoryStats{}, err
	}
	pastAvgResolutionTimeSeries, err := m.store.GetAvgResolutionTimeByInterval(ctx, ruleID, &params)
	if err != nil {
		return rulestatehistorytypes.GettableRuleStateHistoryStats{}, err
	}

	if math.IsNaN(currentAvgResolutionTime) || math.IsInf(currentAvgResolutionTime, 0) {
		currentAvgResolutionTime = 0
	}
	if math.IsNaN(pastAvgResolutionTime) || math.IsInf(pastAvgResolutionTime, 0) {
		pastAvgResolutionTime = 0
	}

	return rulestatehistorytypes.GettableRuleStateHistoryStats{
		TotalCurrentTriggers:           totalCurrentTriggers,
		TotalPastTriggers:              totalPastTriggers,
		CurrentTriggersSeries:          currentTriggersSeries,
		PastTriggersSeries:             pastTriggersSeries,
		CurrentAvgResolutionTime:       currentAvgResolutionTime,
		PastAvgResolutionTime:          pastAvgResolutionTime,
		CurrentAvgResolutionTimeSeries: currentAvgResolutionTimeSeries,
		PastAvgResolutionTimeSeries:    pastAvgResolutionTimeSeries,
	}, nil
}

func (m *module) RecordRuleStateHistory(ctx context.Context, ruleID string, handledRestart bool, itemsToAdd []rulestatehistorytypes.RuleStateHistory) error {
	revisedItemsToAdd := map[uint64]rulestatehistorytypes.RuleStateHistory{}

	// the stored state is only read to reconcile the first record after a restart
	var lastSavedState []rulestatehistorytypes.RuleStateHistory
	if !handledRestart {
		var err error
		lastSavedState, err = m.store.GetLastSavedRuleStateHistory(ctx, ruleID)
		if err != nil {
			return err
		}
	}

	if !handledRestart && len(lastSavedState) > 0 {
		currentItemsByFingerprint := make(map[uint64]rulestatehistorytypes.RuleStateHistory, len(itemsToAdd))
		for _, item := range itemsToAdd {
			currentItemsByFingerprint[item.Fingerprint] = item
		}

		shouldSkip := map[uint64]bool{}
		for _, item := range lastSavedState {
			currentState, ok := currentItemsByFingerprint[item.Fingerprint]
			if !ok {
				if item.State == ruletypes.StateFiring || item.State == ruletypes.StateNoData {
					item.State = ruletypes.StateInactive
					item.StateChanged = true
					item.UnixMilli = time.Now().UnixMilli()
					revisedItemsToAdd[item.Fingerprint] = item
				}
			} else if item.State != currentState.State {
				item.State = currentState.State
				item.StateChanged = true
				item.UnixMilli = time.Now().UnixMilli()
				revisedItemsToAdd[item.Fingerprint] = item
			}

			shouldSkip[item.Fingerprint] = true
		}

		for _, item := range itemsToAdd {
			if _, ok := revisedItemsToAdd[item.Fingerprint]; !ok && !shouldSkip[item.Fingerprint] {
				revisedItemsToAdd[item.Fingerprint] = item
			}
		}

		newState := ruletypes.StateInactive
		for _, item := range revisedItemsToAdd {
			if item.State == ruletypes.StateFiring || item.State == ruletypes.StateNoData {
				newState = ruletypes.StateFiring
				break
			}
		}

		if lastSavedState[0].OverallState != newState {
			for fingerprint, item := range revisedItemsToAdd {
				item.OverallState = newState
				item.OverallStateChanged = true
				revisedItemsToAdd[fingerprint] = item
			}
		}
	} else {
		for _, item := range itemsToAdd {
			revisedItemsToAdd[item.Fingerprint] = item
		}
	}

	if len(revisedItemsToAdd) == 0 {
		return nil
	}

	entries := make([]rulestatehistorytypes.RuleStateHistory, 0, len(revisedItemsToAdd))
	for _, item := range revisedItemsToAdd {
		entries = append(entries, item)
	}

	return m.store.AddRuleStateHistory(ctx, entries)
}
