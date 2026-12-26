package logstelemetryschema

// The tables the template miner exporter writes. A log's pattern is in
// LogPatternMappingsTableName, sharded like the logs by the log's ID, so a
// shard's logs find their mappings on the same shard. Templates and
// evolutions are sharded by pattern ID, so they need a distributed read.
const (
	LogPatternMappingsTableName              = "log_pattern_mappings"
	DistributedLogPatternMappingsTableName   = "distributed_log_pattern_mappings"
	DistributedLogPatternTemplatesTableName  = "distributed_log_pattern_templates"
	DistributedLogPatternEvolutionsTableName = "distributed_log_pattern_evolutions"
	PatternBucketSeconds                     = 1800
	// patternMaxHops stops a loop, which only a hash collision could cause
	patternMaxHops = 64
)
