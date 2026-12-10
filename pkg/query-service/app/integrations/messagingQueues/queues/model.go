package queues

import (
	"fmt"
	"strings"

	v3 "github.com/SigNoz/signoz/pkg/query-service/model/v3"
)

const (
	QueueSystemKafka      = "kafka"
	QueueSystemCelery     = "celery"
	QueueSystemAWSSQS     = "aws_sqs"
	QueueSystemAWSKinesis = "aws_kinesis"
	QueueSystemRedis      = "redis"
)

// NormalizeQueueSystem maps common messaging system aliases to their canonical
// OpenTelemetry messaging.system identifiers used by the overview query.
func NormalizeQueueSystem(raw string) string {
	switch strings.ToLower(strings.TrimSpace(raw)) {
	case "sqs", "aws_sqs", "aws.sqs", "amazon_sqs":
		return QueueSystemAWSSQS
	case "kinesis", "aws_kinesis", "aws.kinesis", "amazon_kinesis":
		return QueueSystemAWSKinesis
	case "redis", "redis_streams", "redis_pubsub", "redis-streams", "redis-pubsub":
		return QueueSystemRedis
	case "kafka":
		return QueueSystemKafka
	case "celery":
		return QueueSystemCelery
	default:
		return strings.TrimSpace(raw)
	}
}

type QueueListRequest struct {
	Start   int64         `json:"start"` // unix nano
	End     int64         `json:"end"`   // unix nano
	Filters *v3.FilterSet `json:"filters"`
	Limit   int           `json:"limit"`
}

func (qr *QueueListRequest) Validate() error {
	if qr.Filters != nil {
		if err := qr.Filters.Validate(); err != nil {
			return err
		}
	}

	if qr.Start < 0 || qr.End < 0 {
		return fmt.Errorf("start and end must be unixnano time")
	}
	if qr.End <= qr.Start {
		return fmt.Errorf("end time must be greater than start time")
	}
	return nil
}
