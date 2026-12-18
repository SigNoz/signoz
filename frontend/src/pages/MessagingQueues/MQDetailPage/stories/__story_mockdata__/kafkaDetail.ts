/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import {
	Querybuildertypesv5QueryEnvelopeBuilderDTOType,
	Querybuildertypesv5RequestTypeDTO,
	type QueryRangeV5200,
	type Querybuildertypesv5QueryRangeRequestDTO,
} from 'api/generated/services/sigNoz.schemas';
import { QueryParams } from 'constants/query';
import ROUTES from 'constants/routes';
import { MessagingQueuesViewTypeOptions } from 'pages/MessagingQueues/MessagingQueuesUtils';
import { NANO_SECOND_MULTIPLIER } from 'store/globalTime';

import {
	queryRangeV5ScalarResultsResponse,
	type ScalarQueryResult,
} from '@/storybook/msw/__story_mockdata__/queryRange';

import {
	CONSUMER_GROUPS,
	KAFKA_SERVICES,
	PARTITIONS,
	RELATIVE_TIME,
	seeded,
	TOPICS,
} from '../../../stories/__story_mockdata__/messagingQueues';

export const KAFKA_VIEWS = [
	MessagingQueuesViewTypeOptions.ConsumerLag,
	MessagingQueuesViewTypeOptions.PartitionLatency,
	MessagingQueuesViewTypeOptions.ProducerLatency,
	MessagingQueuesViewTypeOptions.MetricPage,
] as const;

/** The row the details tables render for, as the page writes it on a click. */
const SELECTED_TIMELINE = {
	group: CONSUMER_GROUPS[0],
	topic: TOPICS[0],
	partition: PARTITIONS[0],
};

const SELECTED_PARTITION = {
	topic: TOPICS[0],
	partition: PARTITIONS[0],
};

const SELECTED_PRODUCER = {
	topic: TOPICS[0],
	service_name: KAFKA_SERVICES[0],
};

/**
 * `setConfigDetail` and `setSelectedTimelineQuery` both write their JSON through
 * `encodeURIComponent` before `URLSearchParams` encodes it again, and the page
 * decodes twice on the way back, so a route that seeds a selection has to carry
 * the same double encoding.
 */
const selectionParam = (value: unknown): string =>
	encodeURIComponent(JSON.stringify(value));

const FIVE_MINUTES_IN_MS = 5 * 60 * 1000;

const timelineSelection = (): string => {
	const now = Date.now();

	return selectionParam({
		...SELECTED_TIMELINE,
		start: now - FIVE_MINUTES_IN_MS,
		end: now,
	});
};

export const kafkaDetailRoute = (
	view: MessagingQueuesViewTypeOptions,
	selected: boolean,
): string => {
	const params = new URLSearchParams({
		[QueryParams.mqServiceView]: view,
		[QueryParams.relativeTime]: RELATIVE_TIME,
	});

	if (selected && view === MessagingQueuesViewTypeOptions.ConsumerLag) {
		params.set(QueryParams.selectedTimelineQuery, timelineSelection());
	}

	if (selected && view === MessagingQueuesViewTypeOptions.PartitionLatency) {
		params.set(QueryParams.configDetail, selectionParam(SELECTED_PARTITION));
	}

	if (selected && view === MessagingQueuesViewTypeOptions.ProducerLatency) {
		params.set(QueryParams.configDetail, selectionParam(SELECTED_PRODUCER));
	}

	return `${ROUTES.MESSAGING_QUEUES_KAFKA_DETAIL}?${params.toString()}`;
};

const CLIENT_IDS = CONSUMER_GROUPS.map((group) => `${group}-client`);

const INSTANCES = KAFKA_SERVICES.map((service) => `${service}-0`);

/**
 * Each pool is one thing a row can be grouped by. A span key and the metric
 * label that joins to it (`messaging.client_id` and `client-id`) share a pool,
 * so a metric row lines up with the span row the page joins it to.
 */
const POOLS: Record<string, { family: string; values: string[] }> = {
	'messaging.destination.name': { family: 'a-topic', values: TOPICS },
	topic: { family: 'a-topic', values: TOPICS },
	'messaging.destination.partition.id': {
		family: 'b-partition',
		values: PARTITIONS,
	},
	'messaging.kafka.consumer.group': {
		family: 'c-group',
		values: CONSUMER_GROUPS,
	},
	'service.name': { family: 'd-service', values: KAFKA_SERVICES },
	'messaging.client_id': { family: 'e-client', values: CLIENT_IDS },
	'client-id': { family: 'e-client', values: CLIENT_IDS },
	'service.instance.id': { family: 'f-instance', values: INSTANCES },
};

/**
 * The row-th combination of the keys' pools. Keys are walked in family order,
 * not the order the query lists them, so two queries grouping by the same
 * families under different names and orders produce the same combination.
 */
const groupValues = (keys: string[], row: number): string[] => {
	const ordered = [...keys].sort((a, b) =>
		(POOLS[a]?.family ?? a).localeCompare(POOLS[b]?.family ?? b),
	);
	const combination: Record<string, string> = {};
	let rest = row;
	[...ordered].reverse().forEach((key) => {
		const values = POOLS[key]?.values ?? [`${key}-${row + 1}`];
		combination[key] = values[rest % values.length];
		rest = Math.floor(rest / values.length);
	});
	return keys.map((key) => combination[key]);
};

/** What each aggregation the tables ask for answers, in its own unit. */
const aggregationValue = (aggregation: string, row: number): number => {
	const total = Math.round(seeded(row, 800, 4000));

	if (aggregation.startsWith('p99(') || aggregation.startsWith('p95(')) {
		return seeded(row, 20, 380) * NANO_SECOND_MULTIPLIER;
	}
	if (aggregation === 'count()') {
		return total;
	}
	if (aggregation.startsWith('countIf(')) {
		return Math.round((total * seeded(row, 0, 8)) / 100);
	}
	if (aggregation === 'rate()') {
		return seeded(row, 0.5, 6);
	}
	if (aggregation.startsWith('avg(')) {
		return seeded(row, 300, 2400);
	}
	if (aggregation === 'kafka.consumer.fetch_latency_avg') {
		return seeded(row, 10, 60);
	}
	return seeded(row, 1200, 8600);
};

/** Metric rows the joined column finds no match for, so it shows its fallback. */
const hasMetricRow = (row: number): boolean => row % 5 !== 4;

export const isKafkaTableRequest = (
	body: Querybuildertypesv5QueryRangeRequestDTO,
): boolean =>
	body.requestType === Querybuildertypesv5RequestTypeDTO.scalar &&
	(body.compositeQuery?.queries ?? []).some(
		(envelope) =>
			envelope.type ===
				Querybuildertypesv5QueryEnvelopeBuilderDTOType.builder_query &&
			envelope.spec?.signal === 'traces',
	);

/**
 * The tables under every view are one span query, plus a metric query the
 * page joins on for byte rate and network latency. Rows are built from what the
 * request groups by and aggregates, so each table gets the columns it asked for.
 */
export const kafkaTableResponse = (
	body: Querybuildertypesv5QueryRangeRequestDTO,
	count: number,
): QueryRangeV5200 =>
	queryRangeV5ScalarResultsResponse(
		(body.compositeQuery?.queries ?? []).flatMap(
			(envelope): ScalarQueryResult[] => {
				if (
					envelope.type !==
					Querybuildertypesv5QueryEnvelopeBuilderDTOType.builder_query
				) {
					return [];
				}
				const { spec } = envelope;
				const groupBy = (spec?.groupBy ?? []).map(({ name }) => name);
				const aggregations = (spec?.aggregations ?? []).map(
					(aggregation) =>
						('metricName' in aggregation && aggregation.metricName) ||
						('expression' in aggregation && aggregation.expression) ||
						'',
				);
				const isMetric = spec?.signal === 'metrics';
				const rows = Array.from({ length: count }, (_unused, row) => row)
					.filter((row) => !isMetric || hasMetricRow(row))
					.map((row) => [
						...groupValues(groupBy, row),
						...aggregations.map((aggregation) => aggregationValue(aggregation, row)),
					]);

				return [
					{
						queryName: spec?.name ?? '',
						groupBy,
						aggregations: aggregations.length,
						rows,
					},
				];
			},
		),
	);
