package logstelemetryschema

import (
	"context"
	"fmt"
	"hash/fnv"
	"strconv"
	"strings"
	"time"

	"github.com/SigNoz/signoz/pkg/errors"
	qbtypes "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
	"github.com/huandu/go-sqlbuilder"
)

// PatternID is the template miner's ID of a pattern: the 64-bit FNV-1a hash
// of its template.
func PatternID(template string) uint64 {
	h := fnv.New64a()
	_, _ = h.Write([]byte(template))
	return h.Sum64()
}

// PatternCondition keeps the logs mapped to the given templates' patterns, or
// to any older pattern that has since widened into one of them.
func (s *storage) PatternCondition(_ context.Context, q qbtypes.QueryInfo, patterns []string, sb *sqlbuilder.SelectBuilder) (string, error) {
	if len(patterns) == 0 {
		return "", errors.NewInvalidInputf(errors.CodeInvalidInput, "function `pattern` expects at least one pattern, e.g. pattern('User <*> logged in')")
	}
	ids := make([]string, len(patterns))
	for i, pattern := range patterns {
		ids[i] = strconv.FormatUint(PatternID(pattern), 10)
	}

	changes := fmt.Sprintf("(SELECT from_id, argMax(to_id, window_id) AS to_id FROM %s.%s GROUP BY from_id)", DBName, LogPatternEvolutionsTableName)
	current := fmt.Sprintf(
		"SELECT ifNull(nullIf(c.to_id, 0), p.id) FROM (SELECT arrayJoin([%s]) AS id) AS p LEFT JOIN %s AS c ON c.from_id = p.id",
		strings.Join(ids, ", "), changes)

	conditions := []string{
		fmt.Sprintf("(pattern_id IN (%s) OR pattern_id IN (SELECT from_id FROM %s WHERE to_id IN (%s)))", current, changes, current),
	}
	if q.StartNs != 0 {
		start := time.Unix(0, int64(q.StartNs))
		conditions = append(conditions,
			sb.GE("ts_bucket_start", uint64(start.Unix())/PatternBucketSeconds*PatternBucketSeconds),
			sb.GE("timestamp", q.StartNs))
	}
	if q.EndNs != 0 {
		end := time.Unix(0, int64(q.EndNs))
		conditions = append(conditions, sb.LE("ts_bucket_start", uint64(end.Unix())), sb.LE("timestamp", q.EndNs))
	}
	mappings := fmt.Sprintf("FROM %s.%s WHERE %s", DBName, LogPatternMappingsTableName, strings.Join(conditions, " AND "))
	// the sort key prefix lets the logs scan skip granules before reading id
	return fmt.Sprintf("((ts_bucket_start, resource_fingerprint) IN (SELECT DISTINCT ts_bucket_start, resource_fingerprint %[2]s) AND %[1]s IN (SELECT log_id %[2]s))",
		LogsV2IDColumn, mappings), nil
}
