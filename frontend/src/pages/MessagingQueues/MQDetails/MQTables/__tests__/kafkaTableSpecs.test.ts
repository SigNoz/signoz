import {
	MetrictypesSpaceAggregationDTO,
	MetrictypesTimeAggregationDTO,
	Querybuildertypesv5OrderDirectionDTO,
	Querybuildertypesv5QueryBuilderQueryGithubComSigNozSignozPkgTypesQuerybuildertypesQuerybuildertypesv5MetricAggregationDTOSignal as MetricSignal,
	Querybuildertypesv5QueryBuilderQueryGithubComSigNozSignozPkgTypesQuerybuildertypesQuerybuildertypesv5TraceAggregationDTOSignal as TraceSignal,
	Querybuildertypesv5QueryEnvelopeBuilderDTOType,
	type Querybuildertypesv5QueryEnvelopeDTO,
	Querybuildertypesv5ReduceToDTO,
} from 'api/generated/services/sigNoz.schemas';
import {
	MessagingQueueServiceDetailType,
	MessagingQueuesViewTypeOptions,
	ProducerLatencyOptions,
} from 'pages/MessagingQueues/MessagingQueuesUtils';

import { getKafkaTableRequest } from '../kafkaTableQuery';
import { KafkaTableSpec } from '../kafkaTableQuery.types';
import { getDetailTableSpec, getOverviewTableSpec } from '../kafkaTableSpecs';

const { asc, desc } = Querybuildertypesv5OrderDirectionDTO;
const BUILDER_QUERY =
	Querybuildertypesv5QueryEnvelopeBuilderDTOType.builder_query;

const P99 = 'p99(duration_nano)';
const COUNT = 'count()';
const ERRORS = 'countIf(has_error = true)';
const RATE = 'rate()';

const TOPIC = 'messaging.destination.name';
const PARTITION = 'messaging.destination.partition.id';
const GROUP = 'messaging.kafka.consumer.group';
const SERVICE = 'service.name';

const PRODUCER_SPANS =
	"kind_string = 'Producer' AND messaging.system = 'kafka'";
const CONSUMER_SPANS =
	"kind_string = 'Consumer' AND messaging.system = 'kafka'";

const timelineQuery = {
	topic: 'orders',
	partition: '2',
	group: 'fraud-consumer',
};
const configDetails = {
	topic: 'orders',
	partition: '2',
	service_name: 'order-producer',
};

const detail = (
	selectedView: MessagingQueuesViewTypeOptions,
	detailType: MessagingQueueServiceDetailType,
): KafkaTableSpec =>
	getDetailTableSpec({ selectedView, detailType, timelineQuery, configDetails });

const spanQuery = ({
	filter,
	groupBy,
	aggregations,
	order,
}: {
	filter: string;
	groupBy: string[];
	aggregations: string[];
	order?: { name: string; direction: Querybuildertypesv5OrderDirectionDTO };
}): Querybuildertypesv5QueryEnvelopeDTO => ({
	type: BUILDER_QUERY,
	spec: {
		name: 'A',
		signal: TraceSignal.traces,
		filter: { expression: filter },
		groupBy: groupBy.map((name) => ({ name })),
		aggregations: aggregations.map((expression) => ({ expression })),
		order: order && [{ key: { name: order.name }, direction: order.direction }],
	},
});

const metricQuery = (
	metricName: string,
	labels: string[],
): Querybuildertypesv5QueryEnvelopeDTO => ({
	type: BUILDER_QUERY,
	spec: {
		name: 'B',
		signal: MetricSignal.metrics,
		aggregations: [
			{
				metricName,
				timeAggregation: MetrictypesTimeAggregationDTO.avg,
				spaceAggregation: MetrictypesSpaceAggregationDTO.avg,
				reduceTo: Querybuildertypesv5ReduceToDTO.avg,
			},
		],
		groupBy: labels.map((name) => ({ name })),
	},
});

describe('Kafka table specs, one per legacy messaging-queues route', () => {
	it.each<[string, KafkaTableSpec, Querybuildertypesv5QueryEnvelopeDTO[]]>([
		[
			'partition-latency/overview',
			getOverviewTableSpec(
				MessagingQueuesViewTypeOptions.PartitionLatency,
				ProducerLatencyOptions.Producers,
			),
			[
				spanQuery({
					filter: PRODUCER_SPANS,
					groupBy: [TOPIC, PARTITION],
					aggregations: [P99, RATE],
					order: { name: TOPIC, direction: asc },
				}),
			],
		],
		[
			'topic-throughput/producer',
			getOverviewTableSpec(
				MessagingQueuesViewTypeOptions.ProducerLatency,
				ProducerLatencyOptions.Producers,
			),
			[
				spanQuery({
					filter: PRODUCER_SPANS,
					groupBy: [TOPIC, SERVICE],
					aggregations: [P99, COUNT, ERRORS, RATE],
				}),
				metricQuery('kafka.producer.byte-rate', [SERVICE, 'topic']),
			],
		],
		[
			'topic-throughput/consumer',
			getOverviewTableSpec(
				MessagingQueuesViewTypeOptions.ProducerLatency,
				ProducerLatencyOptions.Consumers,
			),
			[
				spanQuery({
					filter: CONSUMER_SPANS,
					groupBy: [TOPIC, SERVICE],
					aggregations: [
						P99,
						COUNT,
						ERRORS,
						RATE,
						'rate_sum(messaging.message.body.size)',
					],
					order: { name: TOPIC, direction: asc },
				}),
			],
		],
		[
			'consumer-lag/producer-details',
			detail(
				MessagingQueuesViewTypeOptions.ConsumerLag,
				MessagingQueueServiceDetailType.ProducerDetails,
			),
			[
				spanQuery({
					filter: `${PRODUCER_SPANS} AND ${TOPIC} = 'orders' AND ${PARTITION} = '2'`,
					groupBy: [SERVICE],
					aggregations: [P99, COUNT, ERRORS, RATE],
					order: { name: SERVICE, direction: asc },
				}),
			],
		],
		[
			'consumer-lag/consumer-details',
			detail(
				MessagingQueuesViewTypeOptions.ConsumerLag,
				MessagingQueueServiceDetailType.ConsumerDetails,
			),
			[
				spanQuery({
					filter: `${CONSUMER_SPANS} AND ${TOPIC} = 'orders' AND ${PARTITION} = '2' AND ${GROUP} = 'fraud-consumer'`,
					groupBy: [SERVICE],
					aggregations: [
						P99,
						COUNT,
						ERRORS,
						RATE,
						'avg(messaging.message.body.size)',
					],
					order: { name: SERVICE, direction: asc },
				}),
			],
		],
		[
			'consumer-lag/network-latency',
			detail(
				MessagingQueuesViewTypeOptions.ConsumerLag,
				MessagingQueueServiceDetailType.NetworkLatency,
			),
			[
				spanQuery({
					filter: `${CONSUMER_SPANS} AND ${GROUP} = 'fraud-consumer' AND ${PARTITION} = '2'`,
					groupBy: ['messaging.client_id', 'service.instance.id', SERVICE],
					aggregations: [RATE],
					order: { name: RATE, direction: desc },
				}),
				metricQuery('kafka.consumer.fetch_latency_avg', [
					'client-id',
					'service.instance.id',
					SERVICE,
				]),
			],
		],
		[
			'partition-latency/consumer',
			detail(
				MessagingQueuesViewTypeOptions.PartitionLatency,
				MessagingQueueServiceDetailType.ConsumerDetails,
			),
			[
				spanQuery({
					filter: `${CONSUMER_SPANS} AND ${TOPIC} = 'orders' AND ${PARTITION} = '2'`,
					groupBy: [GROUP, SERVICE],
					aggregations: [P99, COUNT, ERRORS, RATE],
					order: { name: GROUP, direction: asc },
				}),
			],
		],
		[
			'consumer-lag/producer-details, from the Partition Latency view',
			detail(
				MessagingQueuesViewTypeOptions.PartitionLatency,
				MessagingQueueServiceDetailType.ProducerDetails,
			),
			[
				spanQuery({
					filter: `${PRODUCER_SPANS} AND ${TOPIC} = 'orders' AND ${PARTITION} = '2'`,
					groupBy: [SERVICE],
					aggregations: [P99, COUNT, ERRORS, RATE],
					order: { name: SERVICE, direction: asc },
				}),
			],
		],
		[
			'topic-throughput/producer-details',
			detail(
				MessagingQueuesViewTypeOptions.ProducerLatency,
				MessagingQueueServiceDetailType.ProducerDetails,
			),
			[
				spanQuery({
					filter: `${PRODUCER_SPANS} AND ${TOPIC} = 'orders' AND ${SERVICE} = 'order-producer'`,
					groupBy: [PARTITION],
					aggregations: [P99, COUNT, ERRORS, RATE],
				}),
			],
		],
		[
			'topic-throughput/consumer-details',
			detail(
				MessagingQueuesViewTypeOptions.ProducerLatency,
				MessagingQueueServiceDetailType.ConsumerDetails,
			),
			[
				spanQuery({
					filter: `${CONSUMER_SPANS} AND ${TOPIC} = 'orders' AND ${SERVICE} = 'order-producer'`,
					groupBy: [PARTITION],
					aggregations: [P99, COUNT, ERRORS, RATE],
				}),
			],
		],
	])('%s sends the query the legacy SQL ran', (_route, spec, queries) => {
		expect(
			getKafkaTableRequest(spec, 0, 1).compositeQuery?.queries,
		).toStrictEqual(queries);
	});
});
