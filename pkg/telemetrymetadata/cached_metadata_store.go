package telemetrymetadata

import (
	"context"
	"fmt"
	"maps"
	"slices"
	"strings"
	"time"

	"github.com/SigNoz/signoz/pkg/telemetryschema/metricstelemetryschema"
	"github.com/SigNoz/signoz/pkg/types/metrictypes"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

const (
	// unresolvedCacheTTL caps how long a lookup that missed a key or a metric is
	// cached, so one that is being ingested for the first time shows up quickly.
	unresolvedCacheTTL = 5 * time.Second
	// temporalityCacheWindow is the granularity the end of a query window is cached at.
	temporalityCacheWindow = 5 * time.Minute
)

type cachedKeys struct {
	keys     map[string][]*telemetrytypes.TelemetryFieldKey
	complete bool
}

type cachedTemporalities struct {
	temporalities map[string]metrictypes.Temporality
	types         map[string]metrictypes.Type
	reduced       map[string]bool
}

// cachedMetadataStore caches the lookups every query build repeats: field keys and
// metric temporality.
type cachedMetadataStore struct {
	telemetrytypes.MetadataStore
	ttl           time.Duration
	keys          *ttlCache[cachedKeys]
	temporalities *ttlCache[cachedTemporalities]
}

func newCachedMetadataStore(store telemetrytypes.MetadataStore, ttl time.Duration) *cachedMetadataStore {
	return &cachedMetadataStore{
		MetadataStore: store,
		ttl:           ttl,
		keys:          newTTLCache[cachedKeys](),
		temporalities: newTTLCache[cachedTemporalities](),
	}
}

func (s *cachedMetadataStore) GetKeys(ctx context.Context, orgID valuer.UUID, selector *telemetrytypes.FieldKeySelector) (map[string][]*telemetrytypes.TelemetryFieldKey, bool, error) {
	selectors := []*telemetrytypes.FieldKeySelector{selector}
	return s.getKeys(ctx, "single;"+keysCacheKey(orgID, selectors), selectors, func(ctx context.Context) (map[string][]*telemetrytypes.TelemetryFieldKey, bool, error) {
		return s.MetadataStore.GetKeys(ctx, orgID, selector)
	})
}

func (s *cachedMetadataStore) GetKeysMulti(ctx context.Context, orgID valuer.UUID, selectors []*telemetrytypes.FieldKeySelector) (map[string][]*telemetrytypes.TelemetryFieldKey, bool, error) {
	return s.getKeys(ctx, "multi;"+keysCacheKey(orgID, selectors), selectors, func(ctx context.Context) (map[string][]*telemetrytypes.TelemetryFieldKey, bool, error) {
		return s.MetadataStore.GetKeysMulti(ctx, orgID, selectors)
	})
}

func (s *cachedMetadataStore) GetKey(ctx context.Context, orgID valuer.UUID, selector *telemetrytypes.FieldKeySelector) ([]*telemetrytypes.TelemetryFieldKey, error) {
	keys, _, err := s.GetKeys(ctx, orgID, selector)
	if err != nil {
		return nil, err
	}
	return keys[selector.Name], nil
}

func (s *cachedMetadataStore) FetchTemporality(ctx context.Context, orgID valuer.UUID, start, end uint64, metricName string) (metrictypes.Temporality, error) {
	if metricName == "" {
		return s.MetadataStore.FetchTemporality(ctx, orgID, start, end, metricName)
	}

	temporalities, err := s.FetchTemporalityMulti(ctx, orgID, start, end, metricName)
	if err != nil {
		return metrictypes.Unknown, err
	}
	return temporalities[metricName], nil
}

func (s *cachedMetadataStore) FetchTemporalityMulti(ctx context.Context, orgID valuer.UUID, start, end uint64, metricNames ...string) (map[string]metrictypes.Temporality, error) {
	temporalities, _, _, err := s.FetchTemporalityAndTypeMulti(ctx, orgID, start, end, metricNames...)
	return temporalities, err
}

func (s *cachedMetadataStore) FetchTemporalityAndTypeMulti(ctx context.Context, orgID valuer.UUID, start, end uint64, metricNames ...string) (map[string]metrictypes.Temporality, map[string]metrictypes.Type, map[string]bool, error) {
	cached, err := s.temporalities.get(ctx, temporalityCacheKey(orgID, start, end, metricNames), func(ctx context.Context) (cachedTemporalities, time.Duration, error) {
		temporalities, types, reduced, err := s.MetadataStore.FetchTemporalityAndTypeMulti(ctx, orgID, start, end, metricNames...)
		if err != nil {
			return cachedTemporalities{}, 0, err
		}

		resolved := !slices.ContainsFunc(metricNames, func(name string) bool { return types[name] == metrictypes.UnspecifiedType })
		return cachedTemporalities{temporalities: temporalities, types: types, reduced: reduced}, s.ttlFor(resolved), nil
	})
	if err != nil {
		return nil, nil, nil, err
	}

	return maps.Clone(cached.temporalities), maps.Clone(cached.types), maps.Clone(cached.reduced), nil
}

func (s *cachedMetadataStore) PromotePaths(ctx context.Context, entry telemetrytypes.EvolutionEntry, paths ...string) error {
	defer s.keys.purge()
	return s.MetadataStore.PromotePaths(ctx, entry, paths...)
}

func (s *cachedMetadataStore) getKeys(
	ctx context.Context,
	cacheKey string,
	selectors []*telemetrytypes.FieldKeySelector,
	fetch func(context.Context) (map[string][]*telemetrytypes.TelemetryFieldKey, bool, error),
) (map[string][]*telemetrytypes.TelemetryFieldKey, bool, error) {
	cached, err := s.keys.get(ctx, cacheKey, func(ctx context.Context) (cachedKeys, time.Duration, error) {
		keys, complete, err := fetch(ctx)
		if err != nil {
			return cachedKeys{}, 0, err
		}

		resolved := !slices.ContainsFunc(selectors, func(selector *telemetrytypes.FieldKeySelector) bool {
			return selector.SelectorMatchType == telemetrytypes.FieldSelectorMatchTypeExact && len(keys[selector.Name]) == 0
		})
		return cachedKeys{keys: keys, complete: complete}, s.ttlFor(resolved && len(keys) > 0), nil
	})
	if err != nil {
		return nil, false, err
	}

	// callers enrich the keys and add their own to the map
	copied := make(map[string][]*telemetrytypes.TelemetryFieldKey, len(cached.keys))
	for name, keys := range cached.keys {
		copiedKeys := make([]*telemetrytypes.TelemetryFieldKey, len(keys))
		for i, key := range keys {
			copiedKeys[i] = key.Copy()
		}
		copied[name] = copiedKeys
	}
	return copied, cached.complete, nil
}

func (s *cachedMetadataStore) ttlFor(resolved bool) time.Duration {
	if resolved {
		return s.ttl
	}
	return min(s.ttl, unresolvedCacheTTL)
}

// keysCacheKey leaves out the time range, which key lookups ignore.
func keysCacheKey(orgID valuer.UUID, selectors []*telemetrytypes.FieldKeySelector) string {
	parts := make([]string, len(selectors))
	for i, selector := range selectors {
		var metricContext telemetrytypes.MetricContext
		if selector.MetricContext != nil {
			metricContext = *selector.MetricContext
		}
		parts[i] = fmt.Sprintf("%q", []string{
			selector.Signal.StringValue(),
			selector.Source.StringValue(),
			selector.FieldContext.StringValue(),
			selector.FieldDataType.StringValue(),
			selector.Name,
			selector.SelectorMatchType.StringValue(),
			fmt.Sprint(selector.Limit),
			metricContext.MetricName,
			metricContext.MetricNamespace,
		})
	}
	slices.Sort(parts)

	return orgID.StringValue() + ";" + strings.Join(parts, ";")
}

func temporalityCacheKey(orgID valuer.UUID, start, end uint64, metricNames []string) string {
	adjustedStart, _, tableName, _ := metricstelemetryschema.WhichTSTableToUse(start, end, false, nil)
	names := slices.Clone(metricNames)
	slices.Sort(names)

	return fmt.Sprintf("%s;%s;%d;%d;%q", orgID.StringValue(), tableName, adjustedStart, end/uint64(temporalityCacheWindow.Milliseconds()), slices.Compact(names))
}
