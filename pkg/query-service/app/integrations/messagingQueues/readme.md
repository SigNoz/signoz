## Integration: Messaging Queue

This package contains the `api` and `translation` logic to support messaging queue features.

Currently supported queues:
1) Kafka
2) Celery
3) AWS SQS (`aws_sqs` / `sqs`)
4) AWS Kinesis (`aws_kinesis` / `kinesis`)
5) Redis (Streams, Pub/Sub, and List queues)

For detailed setup, check out our public docs for configuring:
1) Trace collection from Clients (Producer and Consumer)
2) Metrics collection from Brokers, Producers, and Consumers
