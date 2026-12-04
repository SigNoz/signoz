/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import {
	Querybuildertypesv5QueryEnvelopeBuilderDTOType,
	Querybuildertypesv5RequestTypeDTO,
	type QueryRangeV5200,
	type Querybuildertypesv5QueryEnvelopeDTO,
	type Querybuildertypesv5QueryRangeRequestDTO,
} from 'api/generated/services/sigNoz.schemas';
import { NANO_SECOND_MULTIPLIER } from 'store/globalTime';
import type { MetricRangePayloadV5 } from 'types/api/v5/queryRange';

import {
	queryRangeV5ScalarResponse,
	queryRangeV5ScalarResultsResponse,
} from '@/storybook/msw/__story_mockdata__/queryRange';

import {
	KAFKA_SERVICES,
	seeded,
	TOPICS,
} from '../../../stories/__story_mockdata__/messagingQueues';

export const MESSAGING_SYSTEMS = ['mixed', 'celery', 'kafka'] as const;

export type MessagingSystemFilter = (typeof MESSAGING_SYSTEMS)[number];

const CELERY_SERVICES = [
	'billing-worker',
	'email-worker',
	'reports-worker',
	'media-worker',
];

const CELERY_QUEUES = ['billing', 'emails', 'reports', 'media'];

const CELERY_TASKS = [
	'billing.charge_customer',
	'emails.send_welcome',
	'reports.rebuild_daily',
	'media.transcode',
];

/** A span's kind follows what it does, the way the instrumentation sets it. */
const KAFKA_OPERATIONS = [
	{ name: 'publish', kind: 'Producer' },
	{ name: 'process', kind: 'Consumer' },
	{ name: 'receive', kind: 'Consumer' },
];

const CELERY_OPERATIONS = [
	{ name: 'run', kind: 'Consumer' },
	{ name: 'apply_async', kind: 'Producer' },
];

interface QueueRow {
	service: string;
	span: string;
	system: string;
	destination: string;
	kind: string;
}

const cycle = <T>(pool: T[], index: number): T => pool[index % pool.length];

/**
 * A queue is a service, a span and a destination together, so the pools are
 * walked at different rates: on `index % length` alone every fifth row would
 * repeat the first.
 */
const kafkaRow = (index: number): QueueRow => {
	const topic = cycle(TOPICS, index);
	const operation = cycle(KAFKA_OPERATIONS, Math.floor(index / TOPICS.length));

	return {
		service: cycle(KAFKA_SERVICES, index + Math.floor(index / TOPICS.length)),
		span: `${topic} ${operation.name}`,
		system: 'kafka',
		destination: topic,
		kind: operation.kind,
	};
};

const celeryRow = (index: number): QueueRow => {
	const operation = cycle(
		CELERY_OPERATIONS,
		Math.floor(index / CELERY_QUEUES.length),
	);

	return {
		service: cycle(
			CELERY_SERVICES,
			index + Math.floor(index / CELERY_QUEUES.length),
		),
		span: `${operation.name}/${cycle(CELERY_TASKS, index)}`,
		system: 'celery',
		destination: cycle(CELERY_QUEUES, index),
		kind: operation.kind,
	};
};

const rowFor = (index: number, system: MessagingSystemFilter): QueueRow => {
	if (system === 'celery') {
		return celeryRow(index);
	}

	if (system === 'kafka') {
		return kafkaRow(index);
	}

	return index % 2 === 0 ? kafkaRow(index / 2) : celeryRow((index - 1) / 2);
};

/**
 * The error column is a progress bar the page colours at 60% and 90%, so a
 * failing workspace has to push some rows past both thresholds rather than
 * raise every row a little.
 */
const errorPercentage = (index: number, failing: boolean): number => {
	if (!failing) {
		return seeded(index, 0, 4);
	}

	return index % 3 === 0 ? seeded(index, 60, 40) : seeded(index, 5, 45);
};

type BuilderSpec = Extract<
	Querybuildertypesv5QueryEnvelopeDTO,
	{ type: typeof Querybuildertypesv5QueryEnvelopeBuilderDTOType.builder_query }
>['spec'];

const builderSpec = (
	body: Querybuildertypesv5QueryRangeRequestDTO,
): BuilderSpec | undefined => {
	const query = body.compositeQuery?.queries?.find(
		(envelope) =>
			envelope.type ===
			Querybuildertypesv5QueryEnvelopeBuilderDTOType.builder_query,
	);
	return query?.type ===
		Querybuildertypesv5QueryEnvelopeBuilderDTOType.builder_query
		? query.spec
		: undefined;
};

/** The table's request is the only one grouped by `messaging.destination`. */
export const isQueueOverviewRequest = (
	body: Querybuildertypesv5QueryRangeRequestDTO,
): boolean =>
	(builderSpec(body)?.groupBy ?? []).some(
		({ name }) => name === 'messaging.destination',
	);

/**
 * Celery spans carry no `messaging.system` and name their queue on
 * `messaging.destination`; kafka spans set the system and the topic on
 * `messaging.destination.name`. The page derives the system and destination
 * columns from those raw groups.
 */
export const queueOverviewResponse = (
	count: number,
	system: MessagingSystemFilter,
	failing: boolean,
): QueryRangeV5200 =>
	queryRangeV5ScalarResultsResponse([
		{
			queryName: 'A',
			groupBy: [
				'service.name',
				'name',
				'messaging.system',
				'messaging.destination.name',
				'messaging.destination',
				'kind_string',
			],
			aggregations: 4,
			rows: Array.from({ length: count }, (_unused, index) => {
				const row = rowFor(index, system);
				const isCelery = row.system === 'celery';
				const total = Math.round(seeded(index, 400, 6000));

				return [
					row.service,
					row.span,
					isCelery ? null : row.system,
					isCelery ? null : row.destination,
					isCelery ? row.destination : null,
					row.kind,
					seeded(index, 80, 900) * NANO_SECOND_MULTIPLIER,
					total,
					Math.round((total * errorPercentage(index, failing)) / 100),
					seeded(index, 5, 120),
				];
			}),
		},
	]);

/**
 * The three tiles at the top of the detail panel are three `VALUE` requests that
 * differ only by what they aggregate, so they are told apart the way the
 * backend would: the error tile filters on `has_error`, the latency tile
 * aggregates `duration_nano`, and what is left is the request rate.
 */
export const overviewValueResponse = (
	body: Querybuildertypesv5QueryRangeRequestDTO,
	failing: boolean,
): MetricRangePayloadV5 | null => {
	if (body.requestType !== Querybuildertypesv5RequestTypeDTO.scalar) {
		return null;
	}

	const spec = builderSpec(body);

	const isError = (spec?.filter?.expression ?? '').includes('has_error');
	const isLatency = (spec?.aggregations ?? []).some(
		(aggregation) =>
			'expression' in aggregation &&
			aggregation.expression?.includes('duration_nano'),
	);

	const errorRate = failing ? 63.4 : 2.4;
	// The tile divides by 1e6 to label itself in ms.
	const latencyNs = 148 * 1e6;

	return queryRangeV5ScalarResponse(
		isError ? errorRate : isLatency ? latencyNs : 42.6,
		spec?.name ?? 'A',
	);
};
