import {
	Querybuildertypesv5ColumnTypeDTO,
	type Querybuildertypesv5ScalarDataDTO,
} from 'api/generated/services/sigNoz.schemas';
import { MessagingQueueHealthCheckService } from 'pages/MessagingQueues/MessagingQueuesUtils';

import {
	getOnboardingChecks,
	getOnboardingStatusRequest,
} from '../onboardingStatusQuery';

const counts = (
	queryName: string,
	values: number[],
): Querybuildertypesv5ScalarDataDTO => ({
	queryName,
	columns: values.map((_, aggregationIndex) => ({
		name: `__result_${aggregationIndex}`,
		columnType: Querybuildertypesv5ColumnTypeDTO.aggregation,
		aggregationIndex,
	})),
	data: [values],
});

describe('getOnboardingChecks', () => {
	it('reports only missing telemetry when no span arrived', () => {
		expect(
			getOnboardingChecks(MessagingQueueHealthCheckService.Producers, [
				counts('B', [0]),
				counts('A', [0, 0, 0, 0]),
			]),
		).toStrictEqual([
			{
				attribute: 'telemetry ingestion',
				passed: false,
				errorMessage: 'No data available in the given time range',
			},
		]);
	});

	it('checks each producer attribute and the kafka system, sorted by attribute', () => {
		expect(
			getOnboardingChecks(MessagingQueueHealthCheckService.Producers, [
				counts('B', [0]),
				counts('A', [40, 40, 0, 40]),
			]),
		).toStrictEqual([
			{ attribute: 'kind', passed: true },
			{
				attribute: 'messaging.destination.name',
				passed: false,
				errorMessage:
					'messaging.destination.name attribute is not present in your spans',
			},
			{ attribute: 'messaging.destination.partition.id', passed: true },
			{
				attribute: 'messaging.system',
				passed: false,
				errorMessage:
					'messaging.system attribute is not present or not equal to kafka in your spans',
			},
			{ attribute: 'telemetry ingestion', passed: true },
		]);
	});

	it('pairs each consumer count with its own check', () => {
		expect(
			getOnboardingChecks(MessagingQueueHealthCheckService.Consumers, [
				counts('A', [50, 50, 50, 50, 50, 0, 50, 50, 50]),
				counts('B', [50]),
			]),
		).toStrictEqual([
			{ attribute: 'kind', passed: true },
			{ attribute: 'messaging.client_id', passed: true },
			{ attribute: 'messaging.destination.name', passed: true },
			{ attribute: 'messaging.destination.partition.id', passed: true },
			{
				attribute: 'messaging.kafka.consumer.group',
				passed: false,
				errorMessage:
					'messaging.kafka.consumer.group attribute is not present in your spans',
			},
			{ attribute: 'messaging.message.body.size', passed: true },
			{ attribute: 'messaging.system', passed: true },
			{ attribute: 'service.instance.id', passed: true },
			{ attribute: 'service_name', passed: true },
			{ attribute: 'telemetry ingestion', passed: true },
		]);
	});

	it('adds missing telemetry when neither kafka metric arrived', () => {
		expect(
			getOnboardingChecks(MessagingQueueHealthCheckService.Kafka, [
				counts('A', [0]),
				{ queryName: 'B', columns: null, data: [] },
			]).map(({ attribute, passed }) => [attribute, passed]),
		).toStrictEqual([
			['telemetry ingestion', false],
			['kafka.consumer.fetch_latency_avg', false],
			['kafka.consumer_group.lag', false],
		]);
	});

	it('leaves out missing telemetry when one kafka metric arrived', () => {
		expect(
			getOnboardingChecks(MessagingQueueHealthCheckService.Kafka, [
				counts('A', [12]),
				{ queryName: 'B', columns: null, data: [] },
			]).map(({ attribute, passed }) => [attribute, passed]),
		).toStrictEqual([
			['kafka.consumer.fetch_latency_avg', true],
			['kafka.consumer_group.lag', false],
		]);
	});
});

describe('getOnboardingStatusRequest', () => {
	it('counts every consumer check in query A and kafka spans in query B', () => {
		expect(
			getOnboardingStatusRequest(
				MessagingQueueHealthCheckService.Consumers,
				1000,
				2000,
			).compositeQuery?.queries,
		).toStrictEqual([
			{
				type: 'builder_query',
				spec: {
					name: 'A',
					signal: 'traces',
					aggregations: [
						{ expression: 'count()' },
						{ expression: "countIf(kind_string = 'Consumer')" },
						{ expression: 'countIf(service.name EXISTS)' },
						{ expression: 'countIf(messaging.destination.name EXISTS)' },
						{ expression: 'countIf(messaging.destination.partition.id EXISTS)' },
						{ expression: 'countIf(messaging.kafka.consumer.group EXISTS)' },
						{ expression: 'countIf(messaging.message.body.size EXISTS)' },
						{ expression: 'countIf(messaging.client_id EXISTS)' },
						{ expression: 'countIf(service.instance.id EXISTS)' },
					],
				},
			},
			{
				type: 'builder_query',
				spec: {
					name: 'B',
					signal: 'traces',
					filter: { expression: "messaging.system = 'kafka'" },
					aggregations: [{ expression: 'count()' }],
				},
			},
		]);
	});

	it('counts the two kafka metrics for the kafka group', () => {
		expect(
			getOnboardingStatusRequest(
				MessagingQueueHealthCheckService.Kafka,
				1000,
				2000,
			).compositeQuery?.queries,
		).toStrictEqual(
			['kafka.consumer.fetch_latency_avg', 'kafka.consumer_group.lag'].map(
				(metricName, index) => ({
					type: 'builder_query',
					spec: {
						name: index === 0 ? 'A' : 'B',
						signal: 'metrics',
						aggregations: [
							{
								metricName,
								timeAggregation: 'count',
								spaceAggregation: 'sum',
								reduceTo: 'sum',
							},
						],
					},
				}),
			),
		);
	});
});
