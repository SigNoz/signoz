package queues

import (
	"strings"
	"testing"

	v3 "github.com/SigNoz/signoz/pkg/query-service/model/v3"
)

func TestNormalizeQueueSystem(t *testing.T) {
	cases := []struct {
		in   string
		want string
	}{
		{"sqs", QueueSystemAWSSQS},
		{"AWS_SQS", QueueSystemAWSSQS},
		{"aws.sqs", QueueSystemAWSSQS},
		{"kinesis", QueueSystemAWSKinesis},
		{"aws_kinesis", QueueSystemAWSKinesis},
		{"aws.kinesis", QueueSystemAWSKinesis},
		{"redis", QueueSystemRedis},
		{"redis_streams", QueueSystemRedis},
		{"redis_pubsub", QueueSystemRedis},
		{"kafka", QueueSystemKafka},
		{"celery", QueueSystemCelery},
		{"rabbitmq", "rabbitmq"},
	}
	for _, tc := range cases {
		if got := NormalizeQueueSystem(tc.in); got != tc.want {
			t.Errorf("NormalizeQueueSystem(%q) = %q, want %q", tc.in, got, tc.want)
		}
	}
}

func TestQueueListRequestValidate(t *testing.T) {
	valid := &QueueListRequest{
		Start: 1_700_000_000_000_000_000,
		End:   1_700_003_600_000_000_000,
	}
	if err := valid.Validate(); err != nil {
		t.Fatalf("expected nil-filter valid range to pass, got %v", err)
	}

	neg := &QueueListRequest{Start: -1, End: 100}
	if err := neg.Validate(); err == nil {
		t.Fatal("expected negative start to fail validation")
	}

	equalRange := &QueueListRequest{Start: 1000, End: 1000}
	if err := equalRange.Validate(); err == nil {
		t.Fatal("expected end <= start to fail validation")
	}
}

func TestBuildOverviewQueryIncludesSQSKinesisAndRedis(t *testing.T) {
	req := &QueueListRequest{
		Start: 1_700_000_000_000_000_000,
		End:   1_700_003_600_000_000_000,
		Filters: &v3.FilterSet{
			Operator: "AND",
			Items: []v3.FilterItem{
				{
					Key:      v3.AttributeKey{Key: "queue"},
					Operator: v3.FilterOperatorIn,
					Value:    []any{"sqs", "kinesis", "redis"},
				},
				{
					Key:      v3.AttributeKey{Key: "service.name"},
					Operator: v3.FilterOperatorEqual,
					Value:    "checkout-worker",
				},
			},
		},
	}

	q, err := BuildOverviewQuery(req)
	if err != nil {
		t.Fatalf("BuildOverviewQuery failed: %v", err)
	}

	requiredFragments := []string{
		"'aws_sqs'",
		"'aws_kinesis'",
		"'redis'",
		"attributes_string['aws.sqs.queue.url']",
		"attributes_string['aws.kinesis.stream_name']",
		"attributes_string['messaging.redis.channel']",
		"attributes_string['rpc.service'] IN ('SQS', 'Kinesis')",
		"'XADD', 'XREAD', 'XREADGROUP'",
		"messaging_system IN (['aws_sqs','aws_kinesis','redis'])",
		"service_name IN ('checkout-worker')",
	}
	for _, frag := range requiredFragments {
		if !strings.Contains(q.Query, frag) {
			t.Errorf("expected overview SQL to contain %q\nSQL:\n%s", frag, q.Query)
		}
	}
}

func TestBuildOverviewQueryWithNilFilters(t *testing.T) {
	req := &QueueListRequest{
		Start: 1_700_000_000_000_000_000,
		End:   1_700_001_800_000_000_000,
	}
	q, err := BuildOverviewQuery(req)
	if err != nil {
		t.Fatalf("BuildOverviewQuery(nil Filters) failed: %v", err)
	}
	if !strings.Contains(q.Query, "AS messaging_system") {
		t.Errorf("missing messaging_system projection")
	}
	if strings.Contains(q.Query, "messaging_system IN") {
		t.Errorf("unexpected queue filter clause when Filters is nil")
	}
}
