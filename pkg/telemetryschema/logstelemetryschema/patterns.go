package logstelemetryschema

// The tables the template miner exporter writes. A log's pattern is in
// LogPatternMappingsTableName, sharded like the logs by the log's ID, so a
// shard's logs find their mappings on the same shard. Templates and
// evolutions are full copies on every node.
const (
	LogPatternMappingsTableName            = "log_pattern_mappings"
	DistributedLogPatternMappingsTableName = "distributed_log_pattern_mappings"
	LogPatternTemplatesTableName           = "log_pattern_templates"
	LogPatternEvolutionsTableName          = "log_pattern_evolutions"
	PatternBucketSeconds                   = 1800
)
