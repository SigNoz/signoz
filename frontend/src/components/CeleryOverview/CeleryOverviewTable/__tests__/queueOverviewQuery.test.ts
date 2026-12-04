import {
	Querybuildertypesv5ColumnTypeDTO,
	type Querybuildertypesv5ScalarDataDTO,
} from 'api/generated/services/sigNoz.schemas';
import { QueryParams } from 'constants/query';

import {
	getQueueOverviewFilterExpression,
	getQueueOverviewRequest,
	getQueueOverviewRows,
} from '../queueOverviewQuery';

const { group, aggregation } = Querybuildertypesv5ColumnTypeDTO;

const QUEUE_SPANS =
	"(messaging.system = 'kafka' OR celery.action EXISTS OR celery.task_name EXISTS)";

describe('getQueueOverviewFilterExpression', () => {
	it('keeps only kafka and celery spans when no filter is set', () => {
		expect(getQueueOverviewFilterExpression(new URLSearchParams())).toBe(
			QUEUE_SPANS,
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
});
