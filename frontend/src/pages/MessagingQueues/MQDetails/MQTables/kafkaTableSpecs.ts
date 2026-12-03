import { Querybuildertypesv5OrderDirectionDTO } from 'api/generated/services/sigNoz.schemas';
import {
	MessagingQueueServiceDetailType,
	MessagingQueuesViewType,
	MessagingQueuesViewTypeOptions,
	ProducerLatencyOptions,
	SelectedTimelineQuery,
} from 'pages/MessagingQueues/MessagingQueuesUtils';

import { KafkaSpanKind, KafkaTableSpec } from './kafkaTableQuery.types';

const { asc, desc } = Querybuildertypesv5OrderDirectionDTO;

const PARTITION_LATENCY_OVERVIEW: KafkaTableSpec = {
	kind: KafkaSpanKind.Producer,
	filters: {},
	groupBy: ['topic', 'partition'],
	values: ['p99', 'throughput'],
	order: { by: 'topic', direction: asc },
};

const PRODUCERS_OVERVIEW: KafkaTableSpec = {
	kind: KafkaSpanKind.Producer,
	filters: {},
	groupBy: ['topic', 'service_name'],
	values: ['p99', 'error_rate', 'throughput'],
	metricJoin: {
		metricName: 'kafka.producer.byte-rate',
		column: 'byte_rate',
		labels: { service_name: 'service.name', topic: 'topic' },
		missingValue: 0,
	},
};

const CONSUMERS_OVERVIEW: KafkaTableSpec = {
	kind: KafkaSpanKind.Consumer,
	filters: {},
	groupBy: ['topic', 'service_name'],
	values: ['p99', 'error_rate', 'ingestion_rate', 'byte_rate'],
	order: { by: 'topic', direction: asc },
};

export const getOverviewTableSpec = (
	selectedView: MessagingQueuesViewTypeOptions,
	option: ProducerLatencyOptions,
): KafkaTableSpec => {
	if (selectedView !== MessagingQueuesViewType.producerLatency.value) {
		return PARTITION_LATENCY_OVERVIEW;
	}
	return option === ProducerLatencyOptions.Producers
		? PRODUCERS_OVERVIEW
		: CONSUMERS_OVERVIEW;
};

const getProducersOfPartitionSpec = (
	topic?: string,
	partition?: string,
): KafkaTableSpec => ({
	kind: KafkaSpanKind.Producer,
	filters: { topic, partition },
	groupBy: ['service_name'],
	values: ['p99', 'error_percentage', 'throughput'],
	order: { by: 'service_name', direction: asc },
});

const getConsumerLagSpec = (
	detailType: MessagingQueueServiceDetailType,
	{ group, topic, partition }: SelectedTimelineQuery,
): KafkaTableSpec => {
	switch (detailType) {
		case MessagingQueueServiceDetailType.ConsumerDetails:
			return {
				kind: KafkaSpanKind.Consumer,
				filters: { topic, partition, consumer_group: group },
				groupBy: ['service_name'],
				values: ['p99', 'error_rate', 'throughput', 'avg_msg_size'],
				order: { by: 'service_name', direction: asc },
			};
		case MessagingQueueServiceDetailType.NetworkLatency:
			return {
				kind: KafkaSpanKind.Consumer,
				filters: { consumer_group: group, partition },
				groupBy: ['client_id', 'service_instance_id', 'service_name'],
				values: ['throughput'],
				order: { by: 'throughput', direction: desc },
				metricJoin: {
					metricName: 'kafka.consumer.fetch_latency_avg',
					column: 'latency',
					labels: {
						client_id: 'client-id',
						service_instance_id: 'service.instance.id',
						service_name: 'service.name',
					},
					missingValue: 'n/a',
					beforeValues: true,
				},
			};
		default:
			return getProducersOfPartitionSpec(topic, partition);
	}
};

const getPartitionLatencySpec = (
	detailType: MessagingQueueServiceDetailType,
	{ topic, partition }: Record<string, string>,
): KafkaTableSpec =>
	detailType === MessagingQueueServiceDetailType.ConsumerDetails
		? {
				kind: KafkaSpanKind.Consumer,
				filters: { topic, partition },
				groupBy: ['consumer_group', 'service_name'],
				values: ['p99', 'error_rate', 'throughput'],
				order: { by: 'consumer_group', direction: asc },
			}
		: getProducersOfPartitionSpec(topic, partition);

const getProducerLatencySpec = (
	detailType: MessagingQueueServiceDetailType,
	{ topic, service_name }: Record<string, string>,
): KafkaTableSpec => ({
	kind:
		detailType === MessagingQueueServiceDetailType.ConsumerDetails
			? KafkaSpanKind.Consumer
			: KafkaSpanKind.Producer,
	filters: { topic, service_name },
	groupBy: ['partition'],
	values: ['p99', 'error_rate', 'throughput'],
});

export const getDetailTableSpec = ({
	selectedView,
	detailType,
	timelineQuery,
	configDetails,
}: {
	selectedView: MessagingQueuesViewTypeOptions;
	detailType: MessagingQueueServiceDetailType;
	timelineQuery: SelectedTimelineQuery;
	configDetails: Record<string, string>;
}): KafkaTableSpec => {
	switch (selectedView) {
		case MessagingQueuesViewType.consumerLag.value:
			return getConsumerLagSpec(detailType, timelineQuery);
		case MessagingQueuesViewType.producerLatency.value:
			return getProducerLatencySpec(detailType, configDetails);
		default:
			return getPartitionLatencySpec(detailType, configDetails);
	}
};
