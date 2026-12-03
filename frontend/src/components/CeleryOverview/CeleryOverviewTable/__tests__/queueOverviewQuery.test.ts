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
				"(messaging.system IN ['kafka', 'celery'] OR (messaging.system NOT EXISTS AND (celery.action EXISTS OR celery.task_name EXISTS)))",
				"(messaging.destination.name IN ['orders'] OR (messaging.destination.name NOT EXISTS AND messaging.destination IN ['orders']))",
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
	it('names spans without a messaging system celery and falls back to messaging.destination', () => {
		const result: Querybuildertypesv5ScalarDataDTO = {
			queryName: 'A',
			columns: [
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
			],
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
});
