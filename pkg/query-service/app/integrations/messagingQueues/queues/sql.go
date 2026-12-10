package queues

import (
	"fmt"
	"strings"

	v3 "github.com/SigNoz/signoz/pkg/query-service/model/v3"
	format "github.com/SigNoz/signoz/pkg/query-service/utils"
)

func normalizeQueueFilterValue(val any) any {
	switch v := val.(type) {
	case string:
		return NormalizeQueueSystem(v)
	case []string:
		out := make([]string, len(v))
		for i, item := range v {
			out[i] = NormalizeQueueSystem(item)
		}
		return out
	case []any:
		out := make([]any, len(v))
		for i, item := range v {
			if s, ok := item.(string); ok {
				out[i] = NormalizeQueueSystem(s)
			} else {
				out[i] = item
			}
		}
		return out
	default:
		return val
	}
}

// generateOverviewSQL builds the ClickHouse SQL query with optional filters.
// If a filter slice is empty, the query does not constrain on that field.
func generateOverviewSQL(start, end int64, item []v3.FilterItem) string {
	// Convert from nanoseconds to float seconds in Go to avoid decimal overflow in ClickHouse
	startSeconds := float64(start) / 1e9
	endSeconds := float64(end) / 1e9

	timeRangeSecs := endSeconds - startSeconds

	tsBucketStart := startSeconds - 1800
	tsBucketEnd := endSeconds

	var whereClauses []string

	whereClauses = append(whereClauses, fmt.Sprintf("timestamp >= toDateTime64(%f, 9)", startSeconds))
	whereClauses = append(whereClauses, fmt.Sprintf("timestamp <= toDateTime64(%f, 9)", endSeconds))

	for _, filter := range item {
		switch filter.Key.Key {
		case "service.name":
			whereClauses = append(whereClauses, fmt.Sprintf("%s IN (%s)", "service_name", format.ClickHouseFormattedValue(filter.Value)))
		case "name":
			whereClauses = append(whereClauses, fmt.Sprintf("%s IN (%s)", "span_name", format.ClickHouseFormattedValue(filter.Value)))
		case "destination":
			whereClauses = append(whereClauses, fmt.Sprintf("%s IN (%s)", "destination", format.ClickHouseFormattedValue(filter.Value)))
		case "queue":
			whereClauses = append(whereClauses, fmt.Sprintf("%s IN (%s)", "messaging_system", format.ClickHouseFormattedValue(normalizeQueueFilterValue(filter.Value))))
		case "kind_string":
			whereClauses = append(whereClauses, fmt.Sprintf("%s IN (%s)", "kind_string", format.ClickHouseFormattedValue(filter.Value)))
		}
	}

	// Combine all WHERE clauses with AND
	whereSQL := strings.Join(whereClauses, "\n            AND ")

	if len(whereSQL) > 0 {
		whereSQL = fmt.Sprintf("AND %s", whereSQL)
	}

	query := fmt.Sprintf(`
WITH
    processed_traces AS (
        SELECT
            resource_string_service$$name AS service_name,
            name AS span_name,
            CASE
                WHEN lower(attribute_string_messaging$$system) IN ('aws_sqs', 'sqs')
                    OR attributes_string['rpc.service'] = 'SQS'
                    OR has(attributes_string, 'aws.sqs.queue.url')
                    OR has(attributes_string, 'messaging.aws.sqs.queue.url') THEN 'aws_sqs'
                WHEN lower(attribute_string_messaging$$system) IN ('aws_kinesis', 'kinesis')
                    OR attributes_string['rpc.service'] = 'Kinesis'
                    OR has(attributes_string, 'aws.kinesis.stream_name') THEN 'aws_kinesis'
                WHEN lower(attribute_string_messaging$$system) = 'redis'
                    OR (
                        lower(attributes_string['db.system']) = 'redis'
                        AND upper(COALESCE(
                            NULLIF(attributes_string['db.operation.name'], ''),
                            NULLIF(attributes_string['db.operation'], ''),
                            splitByChar(' ', attributes_string['db.statement'])[1]
                        )) IN ('XADD', 'XREAD', 'XREADGROUP', 'XACK', 'PUBLISH', 'SUBSCRIBE', 'PSUBSCRIBE', 'LPUSH', 'RPUSH', 'LPOP', 'RPOP', 'BLPOP', 'BRPOP')
                    ) THEN 'redis'
                WHEN attribute_string_messaging$$system != '' THEN lower(attribute_string_messaging$$system)
                WHEN (has(attributes_string, 'celery.action') OR has(attributes_string, 'celery.task_name')) THEN 'celery'
                ELSE 'undefined'
            END AS messaging_system,
            kind_string,
            COALESCE(
                NULLIF(attributes_string['messaging.destination.name'], ''),
                NULLIF(attributes_string['messaging.destination'], ''),
                NULLIF(attributes_string['aws.sqs.queue.url'], ''),
                NULLIF(attributes_string['messaging.aws.sqs.queue.url'], ''),
                NULLIF(attributes_string['aws.kinesis.stream_name'], ''),
                NULLIF(attributes_string['messaging.redis.channel'], ''),
                NULLIF(attributes_string['db.redis.channel'], '')
            ) AS destination,
            durationNano,
            status_code
        FROM signoz_traces.distributed_signoz_index_v3
        WHERE
            ts_bucket_start >= toDateTime64(%f, 9)
            AND ts_bucket_start <= toDateTime64(%f, 9)
            AND (
                lower(attribute_string_messaging$$system) IN ('kafka', 'aws_sqs', 'sqs', 'aws_kinesis', 'kinesis', 'redis')
                OR attributes_string['rpc.service'] IN ('SQS', 'Kinesis')
                OR has(attributes_string, 'aws.sqs.queue.url')
                OR has(attributes_string, 'messaging.aws.sqs.queue.url')
                OR has(attributes_string, 'aws.kinesis.stream_name')
                OR (
                    lower(attributes_string['db.system']) = 'redis'
                    AND upper(COALESCE(
                        NULLIF(attributes_string['db.operation.name'], ''),
                        NULLIF(attributes_string['db.operation'], ''),
                        splitByChar(' ', attributes_string['db.statement'])[1]
                    )) IN ('XADD', 'XREAD', 'XREADGROUP', 'XACK', 'PUBLISH', 'SUBSCRIBE', 'PSUBSCRIBE', 'LPUSH', 'RPUSH', 'LPOP', 'RPOP', 'BLPOP', 'BRPOP')
                )
                OR has(attributes_string, 'celery.action')
                OR has(attributes_string, 'celery.task_name')
            )
            %s
    ),
    aggregated_metrics AS (
        SELECT
            service_name,
            span_name,
            messaging_system,
            destination,
            kind_string,
            count(*) AS total_count,
            sumIf(1, status_code = 2) AS error_count,
            quantile(0.95)(durationNano) / 1000000 AS p95_latency -- Convert to ms
        FROM
            processed_traces
        GROUP BY
            service_name,
            span_name,
            messaging_system,
            destination,
            kind_string
    )
SELECT
    aggregated_metrics.service_name,
    aggregated_metrics.span_name,
    aggregated_metrics.messaging_system,
    aggregated_metrics.destination,
    aggregated_metrics.kind_string,
    COALESCE(aggregated_metrics.total_count / %f, 0) AS throughput,
    COALESCE((aggregated_metrics.error_count * 100.0) / aggregated_metrics.total_count, 0) AS error_percentage,
    aggregated_metrics.p95_latency
FROM
    aggregated_metrics
ORDER BY
    aggregated_metrics.service_name,
    aggregated_metrics.span_name;
`, tsBucketStart, tsBucketEnd,
		whereSQL, timeRangeSecs,
	)

	return query
}
