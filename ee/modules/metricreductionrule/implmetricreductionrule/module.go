package implmetricreductionrule

import (
	"context"
	"log/slog"
	"sort"
	"time"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/factory"
	"github.com/SigNoz/signoz/pkg/flagger"
	"github.com/SigNoz/signoz/pkg/licensing"
	"github.com/SigNoz/signoz/pkg/modules/dashboard"
	"github.com/SigNoz/signoz/pkg/modules/metricreductionrule"
	"github.com/SigNoz/signoz/pkg/querybuilder"
	"github.com/SigNoz/signoz/pkg/queryparser"
	"github.com/SigNoz/signoz/pkg/ruler/rulestore/sqlrulestore"
	"github.com/SigNoz/signoz/pkg/sqlstore"
	"github.com/SigNoz/signoz/pkg/telemetrystore"
	"github.com/SigNoz/signoz/pkg/types/featuretypes"
	"github.com/SigNoz/signoz/pkg/types/metricreductionruletypes"
	"github.com/SigNoz/signoz/pkg/types/metrictypes"
	"github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
	"github.com/SigNoz/signoz/pkg/types/ruletypes"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

const (
	// effectiveFromMargin delays effective_from so the collector picks up the synced rule before it
	// goes live; it must be >= the collector's rule-refresh interval (~2m worst case,
	// see signoz-otel-collector#839).
	effectiveFromMargin = 2 * time.Minute
	// uiActivationDelay keeps a rule shown as "pending" in the UI for a while after it goes live to
	// the collector, so the user doesn't see "active" before reduced data is actually flowing. The
	// user-facing pending window is effectiveFromMargin + uiActivationDelay (~5m).
	uiActivationDelay      = 3 * time.Minute
	defaultPreviewLookback = 1 * time.Hour
	statsLookback          = 1 * time.Hour
	timeseriesLookback     = 6 * time.Hour

	pricePerMillionSamplesUSD = 0.1
	monthDuration             = 30 * 24 * time.Hour
)

type module struct {
	store         metricreductionruletypes.Store
	ch            *clickhouse
	dashboard     dashboard.Module
	ruleStore     ruletypes.RuleStore
	licensing     licensing.Licensing
	flagger       flagger.Flagger
	metadataStore telemetrytypes.MetadataStore
	logger        *slog.Logger
}

func NewModule(sqlStore sqlstore.SQLStore, telemetryStore telemetrystore.TelemetryStore, dashboardModule dashboard.Module, queryParser queryparser.QueryParser, licensing licensing.Licensing, flagger flagger.Flagger, metadataStore telemetrytypes.MetadataStore, providerSettings factory.ProviderSettings, threads int) metricreductionrule.Module {
	scoped := factory.NewScopedProviderSettings(providerSettings, "github.com/SigNoz/signoz/ee/modules/metricreductionrule/implmetricreductionrule")
	return &module{
		store:         NewStore(sqlStore),
		ch:            newClickhouse(telemetryStore, threads),
		dashboard:     dashboardModule,
		ruleStore:     sqlrulestore.NewRuleStore(sqlStore, queryParser, providerSettings),
		licensing:     licensing,
		flagger:       flagger,
		metadataStore: metadataStore,
		logger:        scoped.Logger(),
	}
}

func (m *module) checkAccess(ctx context.Context, orgID valuer.UUID) error {
	if !m.flagger.BooleanOrEmpty(ctx, flagger.FeatureEnableMetricsReduction, featuretypes.NewFlaggerEvaluationContext(orgID)) {
		return errors.Newf(errors.TypeUnsupported, metricreductionruletypes.ErrCodeMetricReductionRuleUnsupported, "metric volume control is not enabled")
	}
	if _, err := m.licensing.GetActive(ctx, orgID); err != nil {
		return errors.New(errors.TypeLicenseUnavailable, errors.CodeLicenseUnavailable, "metric volume control requires a valid license").WithAdditional(err.Error())
	}
	return nil
}

func (m *module) List(ctx context.Context, orgID valuer.UUID, params *metricreductionruletypes.ListReductionRulesParams) (*metricreductionruletypes.GettableReductionRules, error) {
	if err := m.checkAccess(ctx, orgID); err != nil {
		return nil, err
	}
	if err := params.Validate(); err != nil {
		return nil, err
	}

	now := time.Now()
	startMs := now.Add(-statsLookback).UnixMilli()
	endMs := now.UnixMilli()

	switch params.OrderBy {
	case metricreductionruletypes.OrderByMetricName, metricreductionruletypes.OrderByLastUpdated:
		return m.listSortedByColumn(ctx, orgID, params, startMs, endMs)
	default:
		return m.listSortedByVolume(ctx, orgID, params, startMs, endMs)
	}
}

func (m *module) listSortedByColumn(ctx context.Context, orgID valuer.UUID, params *metricreductionruletypes.ListReductionRulesParams, startMs, endMs int64) (*metricreductionruletypes.GettableReductionRules, error) {
	domainRules, total, err := m.store.List(ctx, orgID, params)
	if err != nil {
		return nil, err
	}

	metricNames := make([]string, len(domainRules))
	effectiveFrom := make(map[string]int64, len(domainRules))
	for i, rule := range domainRules {
		metricNames[i] = rule.MetricName
		effectiveFrom[rule.MetricName] = rule.EffectiveFrom.UnixMilli()
	}
	volumes, err := m.ch.VolumeByMetric(ctx, metricNames, effectiveFrom, startMs, endMs)
	if err != nil {
		return nil, err
	}
	sampleVolumes, err := m.ch.SampleVolumeByMetric(ctx, metricNames, effectiveFrom, startMs, endMs)
	if err != nil {
		return nil, err
	}

	rules := make([]metricreductionruletypes.GettableReductionRule, 0, len(domainRules))
	for _, rule := range domainRules {
		rules = append(rules, withVolume(toGettableReductionRule(rule), volumes[rule.MetricName], sampleVolumes[rule.MetricName]))
	}

	return &metricreductionruletypes.GettableReductionRules{Rules: rules, Total: total}, nil
}

func (m *module) listSortedByVolume(ctx context.Context, orgID valuer.UUID, params *metricreductionruletypes.ListReductionRulesParams, startMs, endMs int64) (*metricreductionruletypes.GettableReductionRules, error) {
	allRules, total, err := m.store.List(ctx, orgID, &metricreductionruletypes.ListReductionRulesParams{Search: params.Search, MetricName: params.MetricName})
	if err != nil {
		return nil, err
	}
	if total == 0 {
		return &metricreductionruletypes.GettableReductionRules{Rules: []metricreductionruletypes.GettableReductionRule{}, Total: 0}, nil
	}

	metricNames := make([]string, len(allRules))
	effectiveFrom := make(map[string]int64, len(allRules))
	ruleByMetric := make(map[string]*metricreductionruletypes.ReductionRule, len(allRules))
	for i, rule := range allRules {
		metricNames[i] = rule.MetricName
		effectiveFrom[rule.MetricName] = rule.EffectiveFrom.UnixMilli()
		ruleByMetric[rule.MetricName] = rule
	}

	ranked, err := m.ch.RankByVolume(ctx, metricNames, effectiveFrom, params.OrderBy, params.Order, startMs, endMs, params.Offset, params.Limit)
	if err != nil {
		return nil, err
	}

	pageMetricNames := make([]string, 0, len(ranked))
	for _, row := range ranked {
		pageMetricNames = append(pageMetricNames, row.MetricName)
	}

	// TODO(srikanthccv): do we need to run this query? can we just get the same from RankByVolume?
	sampleVolumes, err := m.ch.SampleVolumeByMetric(ctx, pageMetricNames, effectiveFrom, startMs, endMs)
	if err != nil {
		return nil, err
	}

	rules := make([]metricreductionruletypes.GettableReductionRule, 0, len(ranked))
	for _, row := range ranked {
		rule, ok := ruleByMetric[row.MetricName]
		if !ok {
			continue
		}
		rules = append(rules, withVolume(toGettableReductionRule(rule), row, sampleVolumes[row.MetricName]))
	}

	return &metricreductionruletypes.GettableReductionRules{Rules: rules, Total: total}, nil
}

func (m *module) Create(ctx context.Context, orgID valuer.UUID, userEmail string, req *metricreductionruletypes.PostableReductionRule) (*metricreductionruletypes.GettableReductionRule, error) {
	if err := m.checkAccess(ctx, orgID); err != nil {
		return nil, err
	}
	if err := req.Validate(); err != nil {
		return nil, err
	}
	if err := m.validateMetricForReduction(ctx, orgID, req.MetricName); err != nil {
		return nil, err
	}
	now := time.Now()
	rule := metricreductionruletypes.NewReductionRule(orgID, req.MetricName, req.MatchType, req.Labels, now.Add(effectiveFromMargin), userEmail)

	if err := m.store.RunInTx(ctx, func(ctx context.Context) error {
		if err := m.store.Create(ctx, rule); err != nil {
			return err
		}
		return m.ch.Sync(ctx, rule.MetricName, rule.Labels, rule.MatchType.StringValue(), rule.EffectiveFrom.UnixMilli(), false, rule.UpdatedAt)
	}); err != nil {
		return nil, err
	}

	gettable := toGettableReductionRule(rule)
	return &gettable, nil
}

func (m *module) GetByID(ctx context.Context, orgID valuer.UUID, id valuer.UUID) (*metricreductionruletypes.GettableReductionRule, error) {
	if err := m.checkAccess(ctx, orgID); err != nil {
		return nil, err
	}
	rule, err := m.store.GetByID(ctx, orgID, id)
	if err != nil {
		return nil, err
	}
	gettable := toGettableReductionRule(rule)
	return &gettable, nil
}

func (m *module) UpdateByID(ctx context.Context, orgID valuer.UUID, userEmail string, id valuer.UUID, req *metricreductionruletypes.UpdatableReductionRule) (*metricreductionruletypes.GettableReductionRule, error) {
	if err := m.checkAccess(ctx, orgID); err != nil {
		return nil, err
	}
	existing, err := m.store.GetByID(ctx, orgID, id)
	if err != nil {
		return nil, err
	}
	if err := req.Validate(); err != nil {
		return nil, err
	}

	now := time.Now()
	existing.MatchType = req.MatchType
	existing.Labels = metricreductionruletypes.LabelList(req.Labels)
	existing.EffectiveFrom = now.Add(effectiveFromMargin)
	existing.UpdatedAt = now
	existing.UpdatedBy = userEmail

	if err := m.store.RunInTx(ctx, func(ctx context.Context) error {
		if err := m.store.Upsert(ctx, existing); err != nil {
			return err
		}
		return m.ch.Sync(ctx, existing.MetricName, existing.Labels, existing.MatchType.StringValue(), existing.EffectiveFrom.UnixMilli(), false, existing.UpdatedAt)
	}); err != nil {
		return nil, err
	}

	gettable := toGettableReductionRule(existing)
	return &gettable, nil
}

func (m *module) DeleteByID(ctx context.Context, orgID valuer.UUID, id valuer.UUID) error {
	if err := m.checkAccess(ctx, orgID); err != nil {
		return err
	}
	rule, err := m.store.GetByID(ctx, orgID, id)
	if err != nil {
		return err
	}

	now := time.Now()
	effectiveFromMs := now.Add(effectiveFromMargin).UnixMilli()
	return m.store.RunInTx(ctx, func(ctx context.Context) error {
		if err := m.store.DeleteByID(ctx, orgID, id); err != nil {
			return err
		}
		return m.ch.Sync(ctx, rule.MetricName, []string{}, metricreductionruletypes.MatchTypeDrop.StringValue(), effectiveFromMs, true, now)
	})
}

func (m *module) Preview(ctx context.Context, orgID valuer.UUID, req *metricreductionruletypes.PostableReductionRulePreview) (*metricreductionruletypes.GettableReductionRulePreview, error) {
	if err := m.checkAccess(ctx, orgID); err != nil {
		return nil, err
	}
	if err := req.Validate(); err != nil {
		return nil, err
	}
	if err := m.validateMetricForReduction(ctx, orgID, req.MetricName); err != nil {
		return nil, err
	}
	lookback := time.Duration(req.LookbackMs) * time.Millisecond
	if lookback <= 0 {
		lookback = defaultPreviewLookback
	}
	now := time.Now()
	startMs := now.Add(-lookback).UnixMilli()
	endMs := now.UnixMilli()
	current, reduced, reductionPercent, dropped, err := m.estimateVolume(ctx, req.MetricName, req.MatchType, req.Labels, startMs, endMs)
	if err != nil {
		return nil, err
	}

	// Baseline is what the metric keeps today (its current rule, or raw if none) so the preview reads
	// as current -> proposed.
	currentReduced := current
	if existing, gerr := m.store.Get(ctx, orgID, req.MetricName); gerr == nil {
		if _, existingReduced, _, _, eerr := m.estimateVolume(ctx, req.MetricName, existing.MatchType, existing.Labels, startMs, endMs); eerr == nil {
			currentReduced = existingReduced
		}
	}

	return &metricreductionruletypes.GettableReductionRulePreview{
		IngestedSeries:        current,
		CurrentRetainedSeries: currentReduced,
		RetainedSeries:        reduced,
		ReductionPercent:      reductionPercent,
		DroppedLabels:         dropped,
		AffectedAssets:        m.relatedAssetImpact(ctx, orgID, req.MetricName, dropped),
		EffectiveFrom:         now.Add(effectiveFromMargin),
	}, nil
}

func (m *module) Stats(ctx context.Context, orgID valuer.UUID) (*metricreductionruletypes.GettableReductionRuleStats, error) {
	if err := m.checkAccess(ctx, orgID); err != nil {
		return nil, err
	}

	now := time.Now()
	startMs := now.Add(-statsLookback).UnixMilli()
	endMs := now.UnixMilli()

	rules, _, err := m.store.List(ctx, orgID, &metricreductionruletypes.ListReductionRulesParams{})
	if err != nil {
		return nil, err
	}

	metricNames := make([]string, len(rules))
	effectiveFrom := make(map[string]int64, len(rules))
	for i, rule := range rules {
		metricNames[i] = rule.MetricName
		effectiveFrom[rule.MetricName] = rule.EffectiveFrom.UnixMilli()
	}

	volumes, err := m.ch.VolumeByMetric(ctx, metricNames, effectiveFrom, startMs, endMs)
	if err != nil {
		return nil, err
	}
	var ruledIngestedSeries, ruledRetainedSeries uint64
	for _, volume := range volumes {
		ruledIngestedSeries += volume.Ingested
		ruledRetainedSeries += effectiveRetained(volume.Ingested, volume.Reduced)
	}

	sampleVolumes, err := m.ch.SampleVolumeByMetric(ctx, metricNames, effectiveFrom, startMs, endMs)
	if err != nil {
		return nil, err
	}
	var ruledIngestedSamples, ruledRetainedSamples uint64
	for _, sv := range sampleVolumes {
		ruledIngestedSamples += sv.Ingested
		ruledRetainedSamples += effectiveRetained(sv.Ingested, sv.Reduced)
	}

	totalSeries, totalSamples, err := m.ch.TotalVolume(ctx, startMs, endMs)
	if err != nil {
		return nil, err
	}

	return &metricreductionruletypes.GettableReductionRuleStats{
		IngestedSeries:             totalSeries,
		RetainedSeries:             clampSub(totalSeries, ruledIngestedSeries-ruledRetainedSeries),
		IngestedSamples:            totalSamples,
		RetainedSamples:            clampSub(totalSamples, ruledIngestedSamples-ruledRetainedSamples),
		EstimatedMonthlySavingsUsd: monthlySavingsUSD(ruledIngestedSamples, ruledRetainedSamples, startMs, endMs),
	}, nil
}

func clampSub(a, b uint64) uint64 {
	if a < b {
		return 0
	}
	return a - b
}

// monthlySavingsUSD extrapolates the windowed sample reduction to a monthly figure at the per-sample
// list price. Ingested is gated to effective_from upstream, so pre-activation hours don't inflate it.
func monthlySavingsUSD(ingestedSamples, reducedSamples uint64, startMs, endMs int64) float64 {
	if reducedSamples >= ingestedSamples || endMs <= startMs {
		return 0
	}
	savedSamples := float64(ingestedSamples - reducedSamples)
	monthlySamples := savedSamples * float64(monthDuration.Milliseconds()) / float64(endMs-startMs)
	return monthlySamples / 1_000_000 * pricePerMillionSamplesUSD
}

func (m *module) Timeseries(ctx context.Context, orgID valuer.UUID) (*querybuildertypesv5.QueryRangeResponse, error) {
	if err := m.checkAccess(ctx, orgID); err != nil {
		return nil, err
	}

	now := time.Now()
	startMs := now.Add(-timeseriesLookback).UnixMilli()
	endMs := now.UnixMilli()

	allRules, _, err := m.store.List(ctx, orgID, &metricreductionruletypes.ListReductionRulesParams{})
	if err != nil {
		return nil, err
	}
	metricNames := make([]string, len(allRules))
	effectiveFrom := make(map[string]int64, len(allRules))
	for i, rule := range allRules {
		metricNames[i] = rule.MetricName
		effectiveFrom[rule.MetricName] = rule.EffectiveFrom.UnixMilli()
	}

	points, err := m.ch.SampleTimeseries(ctx, metricNames, effectiveFrom, startMs, endMs)
	if err != nil {
		return nil, err
	}

	return buildVolumeTimeseries(points), nil
}

func buildVolumeTimeseries(points []volumePoint) *querybuildertypesv5.QueryRangeResponse {
	ingested := make([]*querybuildertypesv5.TimeSeriesValue, 0, len(points))
	reduced := make([]*querybuildertypesv5.TimeSeriesValue, 0, len(points))
	for _, point := range points {
		ingested = append(ingested, &querybuildertypesv5.TimeSeriesValue{Timestamp: point.TimestampMs, Value: float64(point.Ingested)})
		reduced = append(reduced, &querybuildertypesv5.TimeSeriesValue{Timestamp: point.TimestampMs, Value: float64(point.Reduced)})
	}

	return &querybuildertypesv5.QueryRangeResponse{
		Type: querybuildertypesv5.RequestTypeTimeSeries,
		Data: querybuildertypesv5.QueryData{
			Results: []any{
				&querybuildertypesv5.TimeSeriesData{
					QueryName: "reduction_volume",
					Aggregations: []*querybuildertypesv5.AggregationBucket{
						{
							Series: []*querybuildertypesv5.TimeSeries{
								{Labels: []*querybuildertypesv5.Label{{Key: telemetrytypes.TelemetryFieldKey{Name: "series"}, Value: "ingested"}}, Values: ingested},
								{Labels: []*querybuildertypesv5.Label{{Key: telemetrytypes.TelemetryFieldKey{Name: "series"}, Value: "retained"}}, Values: reduced},
							},
						},
					},
				},
			},
		},
	}
}

func (m *module) validateMetricForReduction(ctx context.Context, orgID valuer.UUID, metricName string) error {
	if querybuilder.IsSpanMetric(metricName) {
		return errors.Newf(errors.TypeInvalidInput, metricreductionruletypes.ErrCodeMetricReductionRuleSpanMetric,
			"span metrics cannot be reduced")
	}

	lastSeen, err := m.metadataStore.FetchLastSeenInfoMulti(ctx, orgID, metricName)
	if err != nil {
		return err
	}
	if lastSeen[metricName] == 0 {
		return errors.NewNotFoundf(errors.CodeNotFound, "metric not found: %q", metricName)
	}

	now := time.Now()
	startTs := uint64(now.Add(-defaultPreviewLookback).UnixMilli())
	endTs := uint64(now.UnixMilli())
	_, types, _, err := m.metadataStore.FetchTemporalityAndTypeMulti(ctx, orgID, startTs, endTs, metricName)
	if err != nil {
		return err
	}
	if types[metricName] == metrictypes.ExpHistogramType {
		return errors.Newf(errors.TypeInvalidInput, metricreductionruletypes.ErrCodeMetricReductionRuleUnsupportedMetricType,
			"exponential histogram metrics cannot be reduced in v1")
	}
	return nil
}

func (m *module) relatedAssetImpact(ctx context.Context, orgID valuer.UUID, metricName string, dropped []string) []metricreductionruletypes.AffectedAsset {
	affected := make([]metricreductionruletypes.AffectedAsset, 0)
	droppedSet := make(map[string]struct{}, len(dropped))
	for _, label := range dropped {
		droppedSet[label] = struct{}{}
	}

	if dashboards, err := m.dashboard.GetByMetricNamesV2(ctx, orgID, []string{metricName}); err != nil {
		m.logger.WarnContext(ctx, "failed to fetch related dashboards for reduction preview", slog.String("metric_name", metricName), errors.Attr(err))
	} else {
		for _, item := range dashboards[metricName] {
			usedLabels := append(append([]string{}, item.GroupBy...), item.FilterBy...)
			affected = append(affected, metricreductionruletypes.AffectedAsset{
				Type:           metricreductionruletypes.AssetTypeDashboard,
				ID:             item.DashboardID,
				Name:           item.DashboardName,
				Widget:         &metricreductionruletypes.AffectedWidget{ID: item.PanelID, Name: item.PanelName},
				ImpactedLabels: intersectLabels(usedLabels, droppedSet),
			})
		}
	}

	if alerts, err := m.ruleStore.GetStoredRulesByMetricName(ctx, orgID.String(), metricName); err != nil {
		m.logger.WarnContext(ctx, "failed to fetch related alerts for reduction preview", slog.String("metric_name", metricName), errors.Attr(err))
	} else {
		for _, a := range alerts {
			affected = append(affected, metricreductionruletypes.AffectedAsset{
				Type: metricreductionruletypes.AssetTypeAlert,
				ID:   a.AlertID,
				Name: a.AlertName,
			})
		}
	}

	return affected
}

func toGettableReductionRule(rule *metricreductionruletypes.ReductionRule) metricreductionruletypes.GettableReductionRule {
	return metricreductionruletypes.GettableReductionRule{
		Identifiable:  rule.Identifiable,
		TimeAuditable: rule.TimeAuditable,
		UserAuditable: rule.UserAuditable,
		MetricName:    rule.MetricName,
		MatchType:     rule.MatchType,
		Labels:        rule.Labels,
		EffectiveFrom: rule.EffectiveFrom,
		Active:        !rule.EffectiveFrom.Add(uiActivationDelay).After(time.Now()),
	}
}

func effectiveRetained(ingested, reduced uint64) uint64 {
	if reduced == 0 || reduced > ingested {
		return ingested
	}
	return reduced
}

func withVolume(rule metricreductionruletypes.GettableReductionRule, series volumeRow, samples volumeRow) metricreductionruletypes.GettableReductionRule {
	rule.IngestedSeries = series.Ingested
	rule.RetainedSeries = effectiveRetained(series.Ingested, series.Reduced)
	rule.IngestedSamples = samples.Ingested
	rule.RetainedSamples = effectiveRetained(samples.Ingested, samples.Reduced)
	return rule
}

func intersectLabels(keys []string, droppedSet map[string]struct{}) []string {
	seen := make(map[string]struct{})
	var out []string
	for _, key := range keys {
		if _, ok := droppedSet[key]; !ok {
			continue
		}
		if _, dup := seen[key]; dup {
			continue
		}
		seen[key] = struct{}{}
		out = append(out, key)
	}
	return out
}

func resolveDroppedKept(matchType metricreductionruletypes.MatchType, ruleLabels, keys []string) (dropped, kept []string) {
	ruleSet := make(map[string]struct{}, len(ruleLabels))
	for _, l := range ruleLabels {
		ruleSet[l] = struct{}{}
	}

	for _, k := range keys {
		if metricreductionruletypes.IsProtectedLabel(k) {
			kept = append(kept, k)
			continue
		}
		_, listed := ruleSet[k]
		drop := listed
		if matchType == metricreductionruletypes.MatchTypeKeep {
			drop = !listed
		}
		if drop {
			dropped = append(dropped, k)
		} else {
			kept = append(kept, k)
		}
	}

	sort.Strings(dropped)
	sort.Strings(kept)
	return dropped, kept
}

func (m *module) estimateVolume(ctx context.Context, metricName string, matchType metricreductionruletypes.MatchType, labels []string, startMs, endMs int64) (current uint64, reduced uint64, reductionPercent float64, dropped []string, err error) {
	keys, err := m.ch.AttributeKeys(ctx, metricName, startMs, endMs)
	if err != nil {
		return 0, 0, 0, nil, err
	}
	dropped, kept := resolveDroppedKept(matchType, labels, keys)

	current, reduced, err = m.ch.EstimateCardinality(ctx, metricName, kept, startMs, endMs)
	if err != nil {
		return 0, 0, 0, nil, err
	}
	if current > 0 && reduced <= current {
		reductionPercent = (1 - float64(reduced)/float64(current)) * 100
	}
	return current, reduced, reductionPercent, dropped, nil
}
