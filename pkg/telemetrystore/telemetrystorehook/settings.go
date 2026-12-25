package telemetrystorehook

import (
	"context"
	"strings"

	"github.com/ClickHouse/clickhouse-go/v2"
	"github.com/SigNoz/signoz/pkg/factory"
	"github.com/SigNoz/signoz/pkg/telemetrystore"
	"github.com/SigNoz/signoz/pkg/types/ctxtypes"
)

type provider struct {
	settings telemetrystore.QuerySettings
}

func NewSettingsFactory() factory.ProviderFactory[telemetrystore.TelemetryStoreHook, telemetrystore.Config] {
	return factory.NewProviderFactory(factory.MustNewName("settings"), func(ctx context.Context, providerSettings factory.ProviderSettings, config telemetrystore.Config) (telemetrystore.TelemetryStoreHook, error) {
		return NewSettings(ctx, providerSettings, config)
	})
}

func NewSettings(ctx context.Context, providerSettings factory.ProviderSettings, config telemetrystore.Config) (telemetrystore.TelemetryStoreHook, error) {
	return &provider{
		settings: config.Clickhouse.QuerySettings,
	}, nil
}

func (h *provider) BeforeQuery(ctx context.Context, event *telemetrystore.QueryEvent) context.Context {
	return clickhouse.Context(ctx, clickhouse.WithSettings(h.settingsFor(ctx, event.Query)))
}

func (h *provider) AfterQuery(ctx context.Context, event *telemetrystore.QueryEvent) {}

func (h *provider) settingsFor(ctx context.Context, query string) clickhouse.Settings {
	settings := clickhouse.Settings{}

	settings["log_comment"] = ctxtypes.CommentFromContext(ctx).String()

	// The result model has no Variant type: mismatched types must fail with the
	// no-common-type error rather than become a Variant (the 26.8 default).
	settings["use_variant_as_common_type"] = 0

	// Our tables define no column statistics, but ClickHouse still looks for them
	// in every part while it plans a query.
	settings["allow_statistics_optimize"] = 0

	// Computing a quantile sorts the samples of its group, on a single thread
	// unless the groups are split into two levels.
	if strings.Contains(query, "quantile(") {
		settings["group_by_two_level_threshold"] = 1
	}

	if ctx.Value("enforce_max_result_rows") != nil {
		settings["max_result_rows"] = h.settings.MaxResultRows
	}

	if h.settings.MaxBytesToRead != 0 {
		settings["max_bytes_to_read"] = h.settings.MaxBytesToRead
	}

	if h.settings.MaxExecutionTime != 0 {
		settings["max_execution_time"] = h.settings.MaxExecutionTime
	}

	if h.settings.MaxExecutionTimeLeaf != 0 {
		settings["max_execution_time_leaf"] = h.settings.MaxExecutionTimeLeaf
	}

	if h.settings.TimeoutBeforeCheckingExecutionSpeed != 0 {
		settings["timeout_before_checking_execution_speed"] = h.settings.TimeoutBeforeCheckingExecutionSpeed
	}

	if h.settings.IgnoreDataSkippingIndices != "" {
		settings["ignore_data_skipping_indices"] = h.settings.IgnoreDataSkippingIndices
	}

	if ctx.Value("clickhouse_max_threads") != nil {
		if maxThreads, ok := ctx.Value("clickhouse_max_threads").(int); ok {
			settings["max_threads"] = maxThreads
		}
	}

	if ctx.Value("max_result_rows") != nil && ctx.Value("result_overflow_mode") != nil {
		if maxResultRows, ok := ctx.Value("max_result_rows").(int); ok {
			settings["max_result_rows"] = maxResultRows
		}
		settings["result_overflow_mode"] = ctx.Value("result_overflow_mode")
	}

	if ctx.Value("max_rows_to_group_by") != nil && ctx.Value("result_overflow_mode") != nil {
		settings["max_rows_to_group_by"] = ctx.Value("max_rows_to_group_by").(int)
		settings["result_overflow_mode"] = ctx.Value("result_overflow_mode")
	}

	return settings
}
