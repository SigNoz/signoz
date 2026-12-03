import {
	Querybuildertypesv5ColumnTypeDTO,
	Querybuildertypesv5OrderDirectionDTO,
	type Querybuildertypesv5ScalarDataDTO,
} from 'api/generated/services/sigNoz.schemas';
import {
	MessagingQueueServiceDetailType,
	MessagingQueuesViewTypeOptions,
	ProducerLatencyOptions,
} from 'pages/MessagingQueues/MessagingQueuesUtils';

import {
	getKafkaTableColumns,
	getKafkaTableRequest,
	getKafkaTableRows,
} from '../kafkaTableQuery';
import { KafkaSpanKind, KafkaTableSpec } from '../kafkaTableQuery.types';
import { getDetailTableSpec, getOverviewTableSpec } from '../kafkaTableSpecs';

const { group, aggregation } = Querybuildertypesv5ColumnTypeDTO;

const networkLatencySpec: KafkaTableSpec = {
	kind: KafkaSpanKind.Consumer,
	filters: { consumer_group: 'fraud-consumer', partition: '0' },
	groupBy: ['client_id', 'service_instance_id', 'service_name'],
	values: ['throughput'],
	order: {
		by: 'throughput',
		direction: Querybuildertypesv5OrderDirectionDTO.desc,
	},
	metricJoin: {
		metricName: 'kafka.consumer.fetch_latency_avg',
		column: 'latency',
		labels: {
			service_name: 'service.name',
			client_id: 'client-id',
			service_instance_id: 'service.instance.id',
		},
		missingValue: 'n/a',
	},
};

const consumerDetailsSpec: KafkaTableSpec = {
	kind: KafkaSpanKind.Consumer,
	filters: {
		topic: "o'rders",
		partition: '0',
		consumer_group: 'fraud-consumer',
	},
	groupBy: ['service_name'],
	values: ['p99', 'error_rate', 'throughput', 'avg_msg_size'],
	order: {
		by: 'service_name',
		direction: Querybuildertypesv5OrderDirectionDTO.asc,
	},
};

describe('getKafkaTableRequest', () => {
	it('builds one traces scalar query from the selected row', () => {
		expect(
			getKafkaTableRequest(consumerDetailsSpec, 1000.7, 2000.2),
		).toStrictEqual({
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
							filter: {
								expression:
									"kind_string = 'Consumer' AND messaging.system = 'kafka' AND messaging.destination.name = 'o\\'rders' AND messaging.destination.partition.id = '0' AND messaging.kafka.consumer.group = 'fraud-consumer'",
							},
							groupBy: [{ name: 'service.name' }],
							aggregations: [
								{ expression: 'p99(duration_nano)' },
								{ expression: 'count()' },
								{ expression: 'countIf(has_error = true)' },
								{ expression: 'rate()' },
								{ expression: 'avg(messaging.message.body.size)' },
							],
							order: [{ key: { name: 'service.name' }, direction: 'asc' }],
						},
					},
				],
			},
		});
	});

	it('adds the joined metric as a second query grouped by its labels', () => {
		const [spanQuery, metricQuery] =
			getKafkaTableRequest(networkLatencySpec, 0, 1).compositeQuery?.queries ?? [];

		expect(spanQuery.spec).toMatchObject({
			order: [{ key: { name: 'rate()' }, direction: 'desc' }],
		});
		expect(metricQuery).toStrictEqual({
			type: 'builder_query',
			spec: {
				name: 'B',
				signal: 'metrics',
				aggregations: [
					{
						metricName: 'kafka.consumer.fetch_latency_avg',
						timeAggregation: 'avg',
						spaceAggregation: 'avg',
						reduceTo: 'avg',
					},
				],
				groupBy: [
					{ name: 'service.name' },
					{ name: 'client-id' },
					{ name: 'service.instance.id' },
				],
			},
		});
	});
});

describe('getKafkaTableRows', () => {
	it('reads p99 in ms, error rate in percent and an empty group as blank', () => {
		const results: Querybuildertypesv5ScalarDataDTO[] = [
			{
				queryName: 'A',
				columns: [
					{ name: 'service.name', columnType: group },
					{ name: '__result_0', columnType: aggregation, aggregationIndex: 0 },
					{ name: '__result_1', columnType: aggregation, aggregationIndex: 1 },
					{ name: '__result_2', columnType: aggregation, aggregationIndex: 2 },
					{ name: '__result_3', columnType: aggregation, aggregationIndex: 3 },
					{ name: '__result_4', columnType: aggregation, aggregationIndex: 4 },
				],
				data: [
					['order-consumer', 39000000, 534, 7, 0.593, 812.5],
					[null, 1000000, 0, 0, 0, null],
				],
			},
		];

		expect(getKafkaTableRows(consumerDetailsSpec, results)).toStrictEqual([
			{
				key: 0,
				service_name: 'order-consumer',
				p99: 39,
				error_rate: 1.3108614232209739,
				throughput: 0.593,
				avg_msg_size: 812.5,
			},
			{
				key: 1,
				service_name: '',
				p99: 1,
				error_rate: 0,
				throughput: 0,
				avg_msg_size: 0,
			},
		]);
	});

	it('joins the metric on its own label names, whatever order the results come in, and marks unmatched rows', () => {
		const results: Querybuildertypesv5ScalarDataDTO[] = [
			{
				queryName: 'B',
				columns: [
					{ name: 'service.name', columnType: group },
					{ name: 'client-id', columnType: group },
					{ name: 'service.instance.id', columnType: group },
					{ name: '__result_0', columnType: aggregation, aggregationIndex: 0 },
				],
				data: [
					['fraud-consumer', 'fraud-consumer-client-3', 'fraud-consumer-3', 35.234],
				],
			},
			{
				queryName: 'A',
				columns: [
					{ name: 'messaging.client_id', columnType: group },
					{ name: 'service.instance.id', columnType: group },
					{ name: 'service.name', columnType: group },
					{ name: '__result_0', columnType: aggregation, aggregationIndex: 0 },
				],
				data: [
					['fraud-consumer-client-3', 'fraud-consumer-3', 'fraud-consumer', 0.186],
					['order-consumer-client-1', 'order-consumer-1', 'order-consumer', 0.25],
				],
			},
		];

		expect(getKafkaTableRows(networkLatencySpec, results)).toStrictEqual([
			{
				key: 0,
				client_id: 'fraud-consumer-client-3',
				service_instance_id: 'fraud-consumer-3',
				service_name: 'fraud-consumer',
				throughput: 0.186,
				latency: 35.234,
			},
			{
				key: 1,
				client_id: 'order-consumer-client-1',
				service_instance_id: 'order-consumer-1',
				service_name: 'order-consumer',
				throughput: 0.25,
				latency: 'n/a',
			},
		]);
	});
});

describe('getKafkaTableColumns', () => {
	it("puts Network Latency's latency before throughput, as it always was", () => {
		expect(
			getKafkaTableColumns(
				getDetailTableSpec({
					selectedView: MessagingQueuesViewTypeOptions.ConsumerLag,
					detailType: MessagingQueueServiceDetailType.NetworkLatency,
					timelineQuery: {},
					configDetails: {},
				}),
			),
		).toStrictEqual([
			'client_id',
			'service_instance_id',
			'service_name',
			'latency',
			'throughput',
		]);
	});

	it('puts the producers byte rate after the span values', () => {
		expect(
			getKafkaTableColumns(
				getOverviewTableSpec(
					MessagingQueuesViewTypeOptions.ProducerLatency,
					ProducerLatencyOptions.Producers,
				),
			),
		).toStrictEqual([
			'topic',
			'service_name',
			'p99',
			'error_rate',
			'throughput',
			'byte_rate',
		]);
	});
});
