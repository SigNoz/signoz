import {
	Querybuildertypesv5ColumnTypeDTO,
	type Querybuildertypesv5ScalarDataDTO,
} from 'api/generated/services/sigNoz.schemas';
import { QueryParams } from 'constants/query';

import {
	getQueueOverviewFilterExpression,
	getQueueOverviewRequest,
	getQueueOverviewRows,
	SUPPORTED_MESSAGING_SYSTEMS,
} from '../queueOverviewQuery';

const { group, aggregation } = Querybuildertypesv5ColumnTypeDTO;

const QUEUE_SPANS =
	"(messaging.system IN ['kafka', 'celery', 'aws_sqs', 'aws.sqs', 'gcp_pubsub', 'gcp.pubsub', 'aws_kinesis', 'aws.kinesis', 'redis'] OR celery.action EXISTS OR celery.task_name EXISTS)";

describe('getQueueOverviewFilterExpression', () => {
	it('includes kafka, celery, AWS SQS, Google Pub/Sub, AWS Kinesis, and Redis when no filter is set', () => {
		expect(SUPPORTED_MESSAGING_SYSTEMS).toStrictEqual([
			'kafka',
			'celery',
			'aws_sqs',
			'aws.sqs',
			'gcp_pubsub',
			'gcp.pubsub',
			'aws_kinesis',
			'aws.kinesis',
			'redis',
		]);
		expect(getQueueOverviewFilterExpression(new URLSearchParams())).toBe(
			QUEUE_SPANS,
		);
	});

	it('filters non-celery queue systems without adding the blank-system celery fallback', () => {
		const urlQuery = new URLSearchParams({
			[QueryParams.msgSystem]: 'aws_sqs,gcp_pubsub,aws_kinesis,redis',
		});

		expect(getQueueOverviewFilterExpression(urlQuery)).toBe(
			[
				QUEUE_SPANS,
				"messaging.system IN ['aws_sqs', 'gcp_pubsub', 'aws_kinesis', 'redis']",
			].join(' AND '),
		);
	});

	it('matches celery spans by their attributes and destinations on either key', () => {
		const urlQuery = new URLSearchParams({
			[QueryParams.msgSystem]: 'kafka,celery',
			[QueryParams.destination]: 'orders',
			[QueryParams.service]: 'billing-worker',
		});

		expect(getQueueOverviewFilterExpression(urlQuery)).toBe(
			[
				QUEUE_SPANS,
				"service.name IN ['billing-worker']",
				"(messaging.system IN ['kafka', 'celery'] OR ((messaging.system NOT EXISTS OR messaging.system = '') AND (celery.action EXISTS OR celery.task_name EXISTS)))",
				"(messaging.destination.name IN ['orders'] OR ((messaging.destination.name NOT EXISTS OR messaging.destination.name = '') AND messaging.destination IN ['orders']))",
			].join(' AND '),
		);
	});
});

describe('getQueueOverviewRequest', () => {
	it('groups by the keys the legacy SQL derived its columns from', () => {
		expect(getQueueOverviewRequest(1000.7, 2000.2, QUEUE_SPANS)).toStrictEqual({
			schemaVersion: 'v1',
			start: 1000,
			end: 2000,
			requestType: 'scalar',
			compositeQuery: {
				queries: [
					{
						type: 'builder_query',
						spec: {
							name: 'A',
							signal: 'traces',
							filter: { expression: QUEUE_SPANS },
							groupBy: [
								{ name: 'service.name' },
								{ name: 'name' },
								{ name: 'messaging.system' },
								{ name: 'messaging.destination.name' },
								{ name: 'messaging.destination' },
								{ name: 'kind_string' },
							],
							aggregations: [
								{ expression: 'p95(duration_nano)' },
								{ expression: 'count()' },
								{ expression: 'countIf(has_error = true)' },
								{ expression: 'rate()' },
							],
							order: [
								{ key: { name: 'service.name' }, direction: 'asc' },
								{ key: { name: 'name' }, direction: 'asc' },
							],
						},
					},
				],
			},
		});
	});
});

describe('getQueueOverviewRows', () => {
	const RESULT_COLUMNS: Querybuildertypesv5ScalarDataDTO['columns'] = [
		{ name: 'service.name', columnType: group },
		{ name: 'name', columnType: group },
		{ name: 'messaging.system', columnType: group },
		{ name: 'messaging.destination.name', columnType: group },
		{ name: 'messaging.destination', columnType: group },
		{ name: 'kind_string', columnType: group },
		{ name: '__result_0', columnType: aggregation, aggregationIndex: 0 },
		{ name: '__result_1', columnType: aggregation, aggregationIndex: 1 },
		{ name: '__result_2', columnType: aggregation, aggregationIndex: 2 },
		{ name: '__result_3', columnType: aggregation, aggregationIndex: 3 },
	];

	it('names spans without a messaging system celery and falls back to messaging.destination', () => {
		const result: Querybuildertypesv5ScalarDataDTO = {
			queryName: 'A',
			columns: RESULT_COLUMNS,
			data: [
				[
					'billing-worker',
					'run/charge',
					null,
					null,
					'billing',
					'Consumer',
					148e6,
					200,
					5,
					0.4,
				],
			],
		};

		expect(getQueueOverviewRows(result)).toStrictEqual([
			{
				key: 0,
				service_name: 'billing-worker',
				span_name: 'run/charge',
				messaging_system: 'celery',
				destination: 'billing',
				kind_string: 'Consumer',
				error_percentage: 2.5,
				p95_latency: 148,
				throughput: 0.4,
			},
		]);
	});

	it('merges groups that show the same queue, keeping the highest p95', () => {
		const queue = ['celery-worker', 'analytics.tasks.rollup_hourly'];
		const result: Querybuildertypesv5ScalarDataDTO = {
			queryName: 'A',
			columns: RESULT_COLUMNS,
			data: [
				[...queue, 'celery', 'default', 'default', 'Consumer', 7700e6, 73, 0, 0.1],
				[...queue, null, 'default', 'default', 'Consumer', 9000e6, 2, 1, 0.2],
				[...queue, 'celery', 'default', null, 'Consumer', 5000e6, 3, 0, 0.004],
				[...queue, 'celery', 'reports', null, 'Consumer', 6000e6, 4, 0, 0.5],
			],
		};

		expect(getQueueOverviewRows(result)).toStrictEqual([
			{
				key: 0,
				service_name: 'celery-worker',
				span_name: 'analytics.tasks.rollup_hourly',
				messaging_system: 'celery',
				destination: 'default',
				kind_string: 'Consumer',
				error_percentage: 1.2820512820512822,
				p95_latency: 9000,
				throughput: 0.304,
			},
			{
				key: 1,
				service_name: 'celery-worker',
				span_name: 'analytics.tasks.rollup_hourly',
				messaging_system: 'celery',
				destination: 'reports',
				kind_string: 'Consumer',
				error_percentage: 0,
				p95_latency: 6000,
				throughput: 0.5,
			},
		]);
	});

	it('maps AWS SQS, Google Pub/Sub, AWS Kinesis, and Redis spans with destination fallback', () => {
		const result: Querybuildertypesv5ScalarDataDTO = {
			queryName: 'A',
			columns: RESULT_COLUMNS,
			data: [
				[
					'checkout-svc',
					'orders-queue send',
					'aws_sqs',
					'orders-queue',
					null,
					'Producer',
					45e6,
					100,
					2,
					1.5,
				],
				[
					'ingest-svc',
					'events publish',
					'gcp_pubsub',
					'events-topic',
					null,
					'Producer',
					30e6,
					50,
					0,
					0.8,
				],
				[
					'analytics-svc',
					'clickstream put',
					'aws_kinesis',
					null,
					'clickstream',
					'Producer',
					60e6,
					80,
					4,
					2.0,
				],
				[
					'worker-svc',
					'jobs-stream process',
					'redis',
					'jobs-stream',
					null,
					'Consumer',
					12e6,
					400,
					0,
					10.0,
				],
			],
		};

		expect(getQueueOverviewRows(result)).toStrictEqual([
			{
				key: 0,
				service_name: 'checkout-svc',
				span_name: 'orders-queue send',
				messaging_system: 'aws_sqs',
				destination: 'orders-queue',
				kind_string: 'Producer',
				error_percentage: 2,
				p95_latency: 45,
				throughput: 1.5,
			},
			{
				key: 1,
				service_name: 'ingest-svc',
				span_name: 'events publish',
				messaging_system: 'gcp_pubsub',
				destination: 'events-topic',
				kind_string: 'Producer',
				error_percentage: 0,
				p95_latency: 30,
				throughput: 0.8,
			},
			{
				key: 2,
				service_name: 'analytics-svc',
				span_name: 'clickstream put',
				messaging_system: 'aws_kinesis',
				destination: 'clickstream',
				kind_string: 'Producer',
				error_percentage: 5,
				p95_latency: 60,
				throughput: 2,
			},
			{
				key: 3,
				service_name: 'worker-svc',
				span_name: 'jobs-stream process',
				messaging_system: 'redis',
				destination: 'jobs-stream',
				kind_string: 'Consumer',
				error_percentage: 0,
				p95_latency: 12,
				throughput: 10,
			},
		]);
	});
});
