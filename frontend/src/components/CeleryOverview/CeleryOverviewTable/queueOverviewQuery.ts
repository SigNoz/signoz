import {
	Querybuildertypesv5ColumnTypeDTO,
	Querybuildertypesv5OrderDirectionDTO,
	Querybuildertypesv5QueryBuilderQueryGithubComSigNozSignozPkgTypesQuerybuildertypesQuerybuildertypesv5TraceAggregationDTOSignal as TraceSignal,
	Querybuildertypesv5QueryEnvelopeBuilderDTOType,
	type Querybuildertypesv5QueryRangeRequestDTO,
	Querybuildertypesv5RequestTypeDTO,
	type Querybuildertypesv5ScalarDataDTO,
} from 'api/generated/services/sigNoz.schemas';
import { formatValueForExpression } from 'components/QueryBuilderV2/utils';
import { QueryParams } from 'constants/query';
import {
	NS_PER_MS,
	toGroupText,
} from 'pages/MessagingQueues/MessagingQueuesUtils';
import { toFiniteNumber } from 'utils/numericUtils';

import type { RowData } from './CeleryOverviewTable';

const CELERY = 'celery';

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

const CELERY_SPANS = `(${MESSAGING_SYSTEM} NOT EXISTS AND (celery.action EXISTS OR celery.task_name EXISTS))`;
const QUEUE_SPANS = `(${MESSAGING_SYSTEM} = 'kafka' OR celery.action EXISTS OR celery.task_name EXISTS)`;

const inList = (key: string, values: string[]): string =>
	`${key} IN ${formatValueForExpression(values)}`;

const getUrlValues = (
	urlQuery: URLSearchParams,
	param: QueryParams,
): string[] => urlQuery.get(param)?.split(',').filter(Boolean) ?? [];

/** A span's destination is `messaging.destination.name`, else `messaging.destination`. */
const getDestinationFilter = (values: string[]): string =>
	`(${inList(DESTINATION_NAME, values)} OR (${DESTINATION_NAME} NOT EXISTS AND ${inList(DESTINATION, values)}))`;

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
): Querybuildertypesv5QueryRangeRequestDTO => ({
	schemaVersion: 'v1',
	start: Math.floor(startMs),
	end: Math.floor(endMs),
	requestType: Querybuildertypesv5RequestTypeDTO.scalar,
	compositeQuery: {
		queries: [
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
		],
	},
});

export const getQueueOverviewRows = (
	result: Querybuildertypesv5ScalarDataDTO | undefined,
): RowData[] => {
	const columns = result?.columns ?? [];
	const groupIndex = (name: string): number =>
		columns.findIndex(
			(column) =>
				column.columnType === Querybuildertypesv5ColumnTypeDTO.group &&
				column.name === name,
		);
	const aggregationIndex = (index: number): number =>
		columns.findIndex(
			(column) =>
				column.columnType === Querybuildertypesv5ColumnTypeDTO.aggregation &&
				column.aggregationIndex === index,
		);
	const [p95, count, errors, rate] = AGGREGATIONS.map((_, index) =>
		aggregationIndex(index),
	);

	return (result?.data ?? []).map((row, index): RowData => {
		const text = (name: string): string => toGroupText(row[groupIndex(name)]);
		const total = toFiniteNumber(row[count]);

		return {
			key: index,
			service_name: text(SERVICE_NAME),
			span_name: text(SPAN_NAME),
			messaging_system: text(MESSAGING_SYSTEM) || CELERY,
			destination: text(DESTINATION_NAME) || text(DESTINATION),
			kind_string: text(KIND),
			error_percentage: total ? (toFiniteNumber(row[errors]) * 100) / total : 0,
			p95_latency: toFiniteNumber(row[p95]) / NS_PER_MS,
			throughput: toFiniteNumber(row[rate]),
		};
	});
};
