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

// PatternResolutionsQuery maps every pattern that widened (from_id) to the
// pattern its widenings end at (to_id). Each widening is stored as one hop; a
// pattern that widened differently on two collectors follows the newest hop.
func PatternResolutionsQuery() string {
	return fmt.Sprintf(
		"WITH RECURSIVE __pattern_hops AS (SELECT from_id, argMax(to_id, timestamp) AS to_id FROM %s.%s GROUP BY from_id), "+
			"__pattern_walk AS (SELECT from_id, to_id, 1 AS hops FROM __pattern_hops "+
			"UNION ALL SELECT w.from_id AS from_id, h.to_id AS to_id, w.hops + 1 AS hops FROM __pattern_walk AS w INNER JOIN __pattern_hops AS h ON h.from_id = w.to_id WHERE w.hops < %d) "+
			"SELECT from_id, argMax(to_id, hops) AS to_id FROM __pattern_walk GROUP BY from_id",
		DBName, DistributedLogPatternEvolutionsTableName, patternMaxHops)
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

	idList := strings.Join(ids, ", ")

	// each row of the subquery is one current pattern with all its older IDs;
	// the lookup is recursive, so it is read once
	conditions := []string{
		fmt.Sprintf(
			"pattern_id GLOBAL IN (SELECT arrayJoin([%[1]s]) UNION ALL SELECT arrayJoin(ids) FROM (SELECT arrayPushBack(groupArray(from_id), to_id) AS ids FROM (%[2]s) GROUP BY to_id HAVING hasAny(ids, [%[1]s])))",
			idList, PatternResolutionsQuery()),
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
