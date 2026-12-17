package telemetrymetadata

import (
	"context"
	"encoding/json"
	"fmt"
	"log/slog"
	"math/rand/v2"
	"time"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/types/cachetypes"
	"github.com/SigNoz/signoz/pkg/types/metrictypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

const (
	defaultTemporalityKnownSoftTTL   = 15 * time.Minute
	defaultTemporalityKnownHardTTL   = 1 * time.Hour
	defaultTemporalityUnknownSoftTTL = 30 * time.Second
	defaultTemporalityUnknownHardTTL = 2 * time.Minute
	defaultTemporalityJitterFraction = 0.1
	temporalityRefreshTimeout        = 15 * time.Second
)

// TemporalityCacheConfig configures soft/hard TTLs and jitter for metric temporality caching.
type TemporalityCacheConfig struct {
	KnownSoftTTL   time.Duration
	KnownHardTTL   time.Duration
	UnknownSoftTTL time.Duration
	UnknownHardTTL time.Duration
	JitterFraction float64
}

func defaultTemporalityCacheConfig() TemporalityCacheConfig {
	return TemporalityCacheConfig{
		KnownSoftTTL:   defaultTemporalityKnownSoftTTL,
		KnownHardTTL:   defaultTemporalityKnownHardTTL,
		UnknownSoftTTL: defaultTemporalityUnknownSoftTTL,
		UnknownHardTTL: defaultTemporalityUnknownHardTTL,
		JitterFraction: defaultTemporalityJitterFraction,
	}
}

type cachedTemporalityEntry struct {
	Temporality   metrictypes.Temporality `json:"temporality"`
	Type          metrictypes.Type        `json:"type"`
	Reduced       bool                    `json:"reduced"`
	SoftExpiresAt time.Time               `json:"softExpiresAt"`
	HardExpiresAt time.Time               `json:"hardExpiresAt"`
}

func (e *cachedTemporalityEntry) MarshalBinary() ([]byte, error) {
	return json.Marshal(e)
}

func (e *cachedTemporalityEntry) UnmarshalBinary(data []byte) error {
	return json.Unmarshal(data, e)
}

func (e *cachedTemporalityEntry) Clone() cachetypes.Cacheable {
	if e == nil {
		return nil
	}
	cp := *e
	return &cp
}

func (e *cachedTemporalityEntry) Cost() int64 {
	return 128
}

func temporalityCacheKey(reductionEnabled bool, metricName string) string {
	return fmt.Sprintf("temporality:v1:%t:%s", reductionEnabled, metricName)
}

func temporalityInFlightKey(orgID valuer.UUID, reductionEnabled bool, metricName string) string {
	return fmt.Sprintf("%s:%t:%s", orgID.String(), reductionEnabled, metricName)
}

// applyJitter returns d adjusted by a random factor in [-fraction, +fraction].
func applyJitter(d time.Duration, fraction float64) time.Duration {
	if d <= 0 || fraction <= 0 {
		return d
	}
	// rand.Float64() returns [0.0, 1.0); map to [-1.0, 1.0).
	factor := 1.0 + (rand.Float64()*2.0-1.0)*fraction
	jittered := time.Duration(float64(d) * factor)
	if jittered <= 0 {
		return time.Millisecond
	}
	return jittered
}

func (t *telemetryMetaStore) ttlForEntry(temporality metrictypes.Temporality, metricType metrictypes.Type) (time.Duration, time.Duration) {
	cfg := t.temporalityCacheConfig
	if temporality == metrictypes.Unknown && metricType == metrictypes.UnspecifiedType {
		return applyJitter(cfg.UnknownSoftTTL, cfg.JitterFraction), applyJitter(cfg.UnknownHardTTL, cfg.JitterFraction)
	}
	return applyJitter(cfg.KnownSoftTTL, cfg.JitterFraction), applyJitter(cfg.KnownHardTTL, cfg.JitterFraction)
}

func (t *telemetryMetaStore) setTemporalityCacheEntries(
	ctx context.Context,
	orgID valuer.UUID,
	reductionEnabled bool,
	metricNames []string,
	temporalities map[string]metrictypes.Temporality,
	types map[string]metrictypes.Type,
	reduced map[string]bool,
) {
	if t.cache == nil {
		return
	}
	now := t.now()
	for _, metricName := range metricNames {
		temp := temporalities[metricName]
		mType := types[metricName]
		softTTL, hardTTL := t.ttlForEntry(temp, mType)
		if hardTTL < softTTL {
			hardTTL = softTTL
		}
		entry := &cachedTemporalityEntry{
			Temporality:   temp,
			Type:          mType,
			Reduced:       reduced[metricName],
			SoftExpiresAt: now.Add(softTTL),
			HardExpiresAt: now.Add(hardTTL),
		}
		if err := t.cache.Set(ctx, orgID, temporalityCacheKey(reductionEnabled, metricName), entry, hardTTL); err != nil {
			t.logger.WarnContext(ctx, "failed to set metric temporality in cache", slog.String("metric", metricName), errors.Attr(err))
		}
	}
}

func (t *telemetryMetaStore) refreshTemporalityAsync(
	ctx context.Context,
	orgID valuer.UUID,
	queryTimeRangeStartTs, queryTimeRangeEndTs uint64,
	reductionEnabled bool,
	staleMetrics []string,
) {
	toRefresh := make([]string, 0, len(staleMetrics))
	for _, metricName := range staleMetrics {
		inFlightKey := temporalityInFlightKey(orgID, reductionEnabled, metricName)
		if _, loaded := t.temporalityInFlight.LoadOrStore(inFlightKey, struct{}{}); !loaded {
			toRefresh = append(toRefresh, metricName)
		}
	}
	if len(toRefresh) == 0 {
		return
	}

	refreshCtx, cancel := context.WithTimeout(context.WithoutCancel(ctx), temporalityRefreshTimeout)
	go func() {
		defer cancel()
		defer func() {
			for _, metricName := range toRefresh {
				t.temporalityInFlight.Delete(temporalityInFlightKey(orgID, reductionEnabled, metricName))
			}
		}()

		temporalities, types, reduced, err := t.fetchTemporalityAndTypeMultiFromDB(
			refreshCtx,
			orgID,
			queryTimeRangeStartTs,
			queryTimeRangeEndTs,
			reductionEnabled,
			toRefresh...,
		)
		if err != nil {
			t.logger.WarnContext(refreshCtx, "failed to refresh metric temporality in background", errors.Attr(err))
			return
		}
		t.setTemporalityCacheEntries(refreshCtx, orgID, reductionEnabled, toRefresh, temporalities, types, reduced)
	}()
}
