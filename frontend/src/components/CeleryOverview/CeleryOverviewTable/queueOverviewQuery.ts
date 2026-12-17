import {
	Querybuildertypesv5OrderDirectionDTO,
	Querybuildertypesv5QueryBuilderQueryGithubComSigNozSignozPkgTypesQuerybuildertypesQuerybuildertypesv5TraceAggregationDTOSignal as TraceSignal,
	Querybuildertypesv5QueryEnvelopeBuilderDTOType,
	type Querybuildertypesv5QueryRangeRequestDTO,
	type Querybuildertypesv5ScalarDataDTO,
} from 'api/generated/services/sigNoz.schemas';
import { formatValueForExpression } from 'components/QueryBuilderV2/utils';
import { QueryParams } from 'constants/query';
import {
	getAggregationColumnIndex,
	getErrorPercentage,
	getGroupColumnIndex,
	getScalarRequest,
	toGroupText,
} from 'pages/MessagingQueues/MessagingQueuesUtils';
import { NANO_SECOND_MULTIPLIER } from 'store/globalTime';
import { toFiniteNumber } from 'utils/numericUtils';

import type { RowData } from './CeleryOverviewTable';

const CELERY = 'celery';

export const SUPPORTED_MESSAGING_SYSTEMS = [
	'kafka',
	CELERY,
	'aws_sqs',
	'aws.sqs',
	'gcp_pubsub',
	'gcp.pubsub',
	'aws_kinesis',
	'aws.kinesis',
	'redis',
] as const;

const SERVICE_NAME = 'service.name';
const SPAN_NAME = 'name';
const MESSAGING_SYSTEM = 'messaging.system';
const DESTINATION_NAME = 'messaging.destination.name';
const DESTINATION = 'messaging.destination';
const KIND = 'kind_string';

const GROUP_BY = [
	SERVICE_NAME,
	SPAN_NAME,
	MESSAGING_SYSTEM,
	DESTINATION_NAME,
	DESTINATION,
	KIND,
];

const AGGREGATIONS = [
	'p95(duration_nano)',
	'count()',
	'countIf(has_error = true)',
	'rate()',
];

const inList = (key: string, values: readonly string[]): string =>
	`${key} IN ${formatValueForExpression([...values])}`;

/** Missing or empty, as the table treats both when it falls back. */
const getBlankCondition = (key: string): string =>
	`(${key} NOT EXISTS OR ${key} = '')`;

const CELERY_SPANS = `(${getBlankCondition(MESSAGING_SYSTEM)} AND (celery.action EXISTS OR celery.task_name EXISTS))`;
const QUEUE_SPANS = `(${inList(MESSAGING_SYSTEM, SUPPORTED_MESSAGING_SYSTEMS)} OR celery.action EXISTS OR celery.task_name EXISTS)`;

const getUrlValues = (
	urlQuery: URLSearchParams,
	param: QueryParams,
): string[] => urlQuery.get(param)?.split(',').filter(Boolean) ?? [];

/** A span's destination is `messaging.destination.name`, else `messaging.destination`. */
const getDestinationFilter = (values: string[]): string =>
	`(${inList(DESTINATION_NAME, values)} OR (${getBlankCondition(DESTINATION_NAME)} AND ${inList(DESTINATION, values)}))`;

/** Spans without `messaging.system` but with celery attributes count as `celery`. */
const getMessagingSystemFilter = (values: string[]): string =>
	values.includes(CELERY)
		? `(${inList(MESSAGING_SYSTEM, values)} OR ${CELERY_SPANS})`
		: inList(MESSAGING_SYSTEM, values);

export const getQueueOverviewFilterExpression = (
	urlQuery: URLSearchParams,
): string => {
	const filters: [QueryParams, (values: string[]) => string][] = [
		[QueryParams.service, (values): string => inList(SERVICE_NAME, values)],
		[QueryParams.spanName, (values): string => inList(SPAN_NAME, values)],
		[QueryParams.msgSystem, getMessagingSystemFilter],
		[QueryParams.destination, getDestinationFilter],
		[QueryParams.kindString, (values): string => inList(KIND, values)],
	];

	return [
		QUEUE_SPANS,
		...filters.flatMap(([param, toExpression]) => {
			const values = getUrlValues(urlQuery, param);
			return values.length ? [toExpression(values)] : [];
		}),
	].join(' AND ');
};

export const getQueueOverviewRequest = (
	startMs: number,
	endMs: number,
	filterExpression: string,
): Querybuildertypesv5QueryRangeRequestDTO =>
	getScalarRequest(startMs, endMs, [
		{
			type: Querybuildertypesv5QueryEnvelopeBuilderDTOType.builder_query,
			spec: {
				name: 'A',
				signal: TraceSignal.traces,
				filter: { expression: filterExpression },
				groupBy: GROUP_BY.map((name) => ({ name })),
				aggregations: AGGREGATIONS.map((expression) => ({ expression })),
				order: [SERVICE_NAME, SPAN_NAME].map((name) => ({
					key: { name },
					direction: Querybuildertypesv5OrderDirectionDTO.asc,
				})),
			},
		},
	]);

/** Service, span name, messaging system, destination and kind, as displayed. */
type QueueValues = [string, string, string, string, string];

interface QueueTotals {
	values: QueueValues;
	count: number;
	errors: number;
	rate: number;
	p95: number;
}

export const getQueueOverviewRows = (
	result: Querybuildertypesv5ScalarDataDTO | undefined,
): RowData[] => {
	const columns = result?.columns ?? [];
	const [p95Index, countIndex, errorsIndex, rateIndex] = AGGREGATIONS.map(
		(_, index) => getAggregationColumnIndex(columns, index),
	);

	/**
	 * v5 groups by the raw keys, so spans that differ only in which keys they
	 * carry come back as separate groups. Groups showing the same values are one
	 * queue. A p95 can't be combined, so a merged row keeps the highest.
	 */
	const queues = new Map<string, QueueTotals>();
	(result?.data ?? []).forEach((row) => {
		const text = (name: string): string =>
			toGroupText(row[getGroupColumnIndex(columns, name)]);
		const values: QueueValues = [
			text(SERVICE_NAME),
			text(SPAN_NAME),
			text(MESSAGING_SYSTEM) || CELERY,
			text(DESTINATION_NAME) || text(DESTINATION),
			text(KIND),
		];
		const key = JSON.stringify(values);
		const queue = queues.get(key) ?? {
			values,
			count: 0,
			errors: 0,
			rate: 0,
			p95: 0,
		};
		queue.count += toFiniteNumber(row[countIndex]);
		queue.errors += toFiniteNumber(row[errorsIndex]);
		queue.rate += toFiniteNumber(row[rateIndex]);
		queue.p95 = Math.max(queue.p95, toFiniteNumber(row[p95Index]));
		queues.set(key, queue);
	});

	return [...queues.values()].map(
		({ values, count, errors, rate, p95 }, index): RowData => {
			const [service, span, system, destination, kind] = values;
			return {
				key: index,
				service_name: service,
				span_name: span,
				messaging_system: system,
				destination,
				kind_string: kind,
				error_percentage: getErrorPercentage(count, errors),
				p95_latency: p95 / NANO_SECOND_MULTIPLIER,
				// Drops the float noise a sum of rounded rates picks up.
				throughput: Number(rate.toPrecision(12)),
			};
		},
	);
};
