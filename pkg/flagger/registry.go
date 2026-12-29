package flagger

import "github.com/SigNoz/signoz/pkg/types/featuretypes"

var (
	FeatureUseSpanMetrics               = featuretypes.MustNewName("use_span_metrics")
	FeatureHideRootUser                 = featuretypes.MustNewName("hide_root_user")
	FeaturePutMetersInZeus              = featuretypes.MustNewName("put_meters_in_zeus")
	FeatureUseMeterReporter             = featuretypes.MustNewName("use_meter_reporter")
	FeatureUseJSONBody                  = featuretypes.MustNewName("use_json_body")
	FeatureEnableMetricsReduction       = featuretypes.MustNewName("enable_metrics_reduction")
	FeatureResolveSemconvFamilies       = featuretypes.MustNewName("resolve_semconv_families")
	FeatureResolveSemconvMetricFamilies = featuretypes.MustNewName("resolve_semconv_metric_families")
	FeatureUseTraceAttributesJSON       = featuretypes.MustNewName("use_trace_attributes_json")
	FeatureUseNotificationTemplate      = featuretypes.MustNewName("use_notification_template")
	FeatureRejectInvalidClickHouseSQL   = featuretypes.MustNewName("reject_invalid_clickhousesql")
	FeatureEnableLegacyQueryEndpoints   = featuretypes.MustNewName("enable_legacy_query_endpoints")
	FeatureEnableLegacyChannelEndpoints = featuretypes.MustNewName("enable_legacy_channel_endpoints")
	FeatureUseAuthClient                = featuretypes.MustNewName("use_auth_client")
)

func MustNewRegistry() featuretypes.Registry {
	registry, err := featuretypes.NewRegistry(
		&featuretypes.Feature{
			Name:           FeatureUseSpanMetrics,
			Kind:           featuretypes.KindBoolean,
			Stage:          featuretypes.StageStable,
			Description:    "Controls whether to use span metrics",
			DefaultVariant: featuretypes.MustNewName("disabled"),
			Variants:       featuretypes.NewBooleanVariants(),
		},
		&featuretypes.Feature{
			Name:           FeatureHideRootUser,
			Kind:           featuretypes.KindBoolean,
			Stage:          featuretypes.StageStable,
			Description:    "Controls whether root admin user is hidden or not",
			DefaultVariant: featuretypes.MustNewName("disabled"),
			Variants:       featuretypes.NewBooleanVariants(),
		},
		&featuretypes.Feature{
			Name:           FeaturePutMetersInZeus,
			Kind:           featuretypes.KindBoolean,
			Stage:          featuretypes.StageExperimental,
			Description:    "Controls whether usage meters are sent to Zeus instead of the legacy subscriptions service",
			DefaultVariant: featuretypes.MustNewName("disabled"),
			Variants:       featuretypes.NewBooleanVariants(),
		},
		&featuretypes.Feature{
			Name:           FeatureUseMeterReporter,
			Kind:           featuretypes.KindBoolean,
			Stage:          featuretypes.StageExperimental,
			Description:    "Controls whether the enterprise meter reporter runs instead of the noop reporter",
			DefaultVariant: featuretypes.MustNewName("disabled"),
			Variants:       featuretypes.NewBooleanVariants(),
		},
		&featuretypes.Feature{
			Name:           FeatureUseJSONBody,
			Kind:           featuretypes.KindBoolean,
			Stage:          featuretypes.StageExperimental,
			Description:    "Controls whether body JSON querying is enabled",
			DefaultVariant: featuretypes.MustNewName("disabled"),
			Variants:       featuretypes.NewBooleanVariants(),
		},
		&featuretypes.Feature{
			Name:           FeatureEnableMetricsReduction,
			Kind:           featuretypes.KindBoolean,
			Stage:          featuretypes.StageExperimental,
			Description:    "Controls whether metrics cardinality reduction (buffer/reduced tables) is read by the querier",
			DefaultVariant: featuretypes.MustNewName("disabled"),
			Variants:       featuretypes.NewBooleanVariants(),
		},
		&featuretypes.Feature{
			Name:           FeatureResolveSemconvFamilies,
			Kind:           featuretypes.KindBoolean,
			Stage:          featuretypes.StageExperimental,
			Description:    "Controls whether trace, log, and metric queries resolve a semantic-convention attribute name to all the spellings of its family",
			DefaultVariant: featuretypes.MustNewName("disabled"),
			Variants:       featuretypes.NewBooleanVariants(),
		},
		&featuretypes.Feature{
			Name:           FeatureResolveSemconvMetricFamilies,
			Kind:           featuretypes.KindBoolean,
			Stage:          featuretypes.StageExperimental,
			Description:    "Controls whether metric queries read every metric name of a semantic-convention metric family",
			DefaultVariant: featuretypes.MustNewName("disabled"),
			Variants:       featuretypes.NewBooleanVariants(),
		},
		&featuretypes.Feature{
			Name:           FeatureUseTraceAttributesJSON,
			Kind:           featuretypes.KindBoolean,
			Stage:          featuretypes.StageExperimental,
			Description:    "Controls whether trace queries read span attributes from the JSON columns",
			DefaultVariant: featuretypes.MustNewName("disabled"),
			Variants:       featuretypes.NewBooleanVariants(),
		},
		&featuretypes.Feature{
			Name:           FeatureUseNotificationTemplate,
			Kind:           featuretypes.KindBoolean,
			Stage:          featuretypes.StageExperimental,
			Description:    "Controls whether alert rules can use custom notification title and body templates",
			DefaultVariant: featuretypes.MustNewName("disabled"),
			Variants:       featuretypes.NewBooleanVariants(),
		},
		&featuretypes.Feature{
			Name:           FeatureRejectInvalidClickHouseSQL,
			Kind:           featuretypes.KindBoolean,
			Stage:          featuretypes.StageExperimental,
			Description:    "Controls whether ClickHouse SQL queries that fail validation are rejected instead of only logged",
			DefaultVariant: featuretypes.MustNewName("enabled"),
			Variants:       featuretypes.NewBooleanVariants(),
		},
		&featuretypes.Feature{
			Name:           FeatureEnableLegacyQueryEndpoints,
			Kind:           featuretypes.KindBoolean,
			Stage:          featuretypes.StageDeprecated,
			Description:    "Controls whether the deprecated v1, v3 and v4 query, autocomplete and metric metadata endpoints are served",
			DefaultVariant: featuretypes.MustNewName("disabled"),
			Variants:       featuretypes.NewBooleanVariants(),
		},
		&featuretypes.Feature{
			Name:           FeatureEnableLegacyChannelEndpoints,
			Kind:           featuretypes.KindBoolean,
			Stage:          featuretypes.StageDeprecated,
			Description:    "Controls whether the deprecated v1 notification channel endpoints are served",
			DefaultVariant: featuretypes.MustNewName("disabled"),
			Variants:       featuretypes.NewBooleanVariants(),
		},
		&featuretypes.Feature{
			Name:           FeatureUseAuthClient,
			Kind:           featuretypes.KindBoolean,
			Stage:          featuretypes.StageExperimental,
			Description:    "Controls whether auth clients can be created, updated and deleted",
			DefaultVariant: featuretypes.MustNewName("disabled"),
			Variants:       featuretypes.NewBooleanVariants(),
		},
	)
	if err != nil {
		panic(err)
	}

	return registry
}
