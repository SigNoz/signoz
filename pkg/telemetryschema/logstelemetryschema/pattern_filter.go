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
// to any older pattern that has since widened into one of them. negated is set
// when a NOT wraps the condition: the bucket/resource pre-filter only prunes
// granules for the positive form and costs an extra column read under NOT.
func (s *storage) PatternCondition(_ context.Context, q qbtypes.QueryInfo, patterns []string, negated bool, sb *sqlbuilder.SelectBuilder) (string, error) {
	mappings, err := PatternMappingsWhere(q, patterns, sb)
	if err != nil {
		return "", err
	}
	mappings = fmt.Sprintf("FROM %s.%s WHERE %s", DBName, LogPatternMappingsTableName, mappings)
	ids := fmt.Sprintf("%s IN (SELECT log_id %s)", LogsV2IDColumn, mappings)
	if negated {
		return ids, nil
	}
	// the sort key prefix lets the logs scan skip granules before reading id
	return fmt.Sprintf("((ts_bucket_start, resource_fingerprint) IN (SELECT DISTINCT ts_bucket_start, resource_fingerprint %s) AND %s)", mappings, ids), nil
}

// PatternMappingsWhere is the pattern mappings tables' WHERE for the given
// templates' patterns and their older IDs within the query window.
func PatternMappingsWhere(q qbtypes.QueryInfo, patterns []string, sb *sqlbuilder.SelectBuilder) (string, error) {
	if len(patterns) == 0 {
		return "", errors.NewInvalidInputf(errors.CodeInvalidInput, "function `pattern` expects at least one pattern, e.g. pattern('User <*> logged in')")
	}
	ids := make([]string, len(patterns))
	for i, pattern := range patterns {
		ids[i] = strconv.FormatUint(PatternID(pattern), 10)
	}

	changes := fmt.Sprintf("(SELECT from_id, argMax(to_id, window_id) AS to_id FROM %s.%s GROUP BY from_id)", DBName, DistributedLogPatternEvolutionsTableName)
	current := fmt.Sprintf(
		"SELECT ifNull(nullIf(c.to_id, 0), p.id) FROM (SELECT arrayJoin([%s]) AS id) AS p LEFT JOIN %s AS c ON c.from_id = p.id",
		strings.Join(ids, ", "), changes)

	conditions := []string{
		fmt.Sprintf("(pattern_id GLOBAL IN (%s) OR pattern_id GLOBAL IN (SELECT from_id FROM %s WHERE to_id GLOBAL IN (%s)))", current, changes, current),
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
	return strings.Join(conditions, " AND "), nil
}
