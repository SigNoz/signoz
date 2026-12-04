import {
	MetrictypesSpaceAggregationDTO,
	MetrictypesTimeAggregationDTO,
	Querybuildertypesv5ColumnTypeDTO,
	Querybuildertypesv5QueryBuilderQueryGithubComSigNozSignozPkgTypesQuerybuildertypesQuerybuildertypesv5MetricAggregationDTOSignal as MetricSignal,
	Querybuildertypesv5QueryBuilderQueryGithubComSigNozSignozPkgTypesQuerybuildertypesQuerybuildertypesv5TraceAggregationDTOSignal as TraceSignal,
	Querybuildertypesv5QueryEnvelopeBuilderDTOType,
	type Querybuildertypesv5QueryEnvelopeDTO,
	type Querybuildertypesv5QueryRangeRequestDTO,
	Querybuildertypesv5ReduceToDTO,
	Querybuildertypesv5RequestTypeDTO,
	type Querybuildertypesv5ScalarDataDTO,
} from 'api/generated/services/sigNoz.schemas';
import { formatValueForExpression } from 'components/QueryBuilderV2/utils';
import {
	NS_PER_MS,
	RowData,
	toGroupText,
} from 'pages/MessagingQueues/MessagingQueuesUtils';
import { toFiniteNumber } from 'utils/numericUtils';

import {
	KafkaGroupColumn,
	KafkaMetricJoin,
	KafkaTableSpec,
	KafkaValueColumn,
	ReadAggregation,
	SpanAggregation,
} from './types';

const SPAN_QUERY = 'A';
const METRIC_QUERY = 'B';

const GROUP_COLUMN_KEYS: Record<KafkaGroupColumn, string> = {
	topic: 'messaging.destination.name',
	partition: 'messaging.destination.partition.id',
	consumer_group: 'messaging.kafka.consumer.group',
	service_name: 'service.name',
	client_id: 'messaging.client_id',
	service_instance_id: 'service.instance.id',
};

const SPAN_AGGREGATION_EXPRESSIONS: Record<SpanAggregation, string> = {
	p99: 'p99(duration_nano)',
	count: 'count()',
	errors: 'countIf(has_error = true)',
	rate: 'rate()',
	avgBodySize: 'avg(messaging.message.body.size)',
	bodySizeRate: 'rate_sum(messaging.message.body.size)',
};

const getErrorPercentage = (readAggregation: ReadAggregation): number => {
	const count = readAggregation('count');
	return count ? (readAggregation('errors') * 100) / count : 0;
};

const VALUE_COLUMNS: Record<
	KafkaValueColumn,
	{
		aggregations: SpanAggregation[];
		read: (readAggregation: ReadAggregation) => number;
	}
> = {
	p99: {
		aggregations: ['p99'],
		read: (readAggregation) => readAggregation('p99') / NS_PER_MS,
	},
	error_rate: { aggregations: ['count', 'errors'], read: getErrorPercentage },
	error_percentage: {
		aggregations: ['count', 'errors'],
		read: getErrorPercentage,
	},
	throughput: {
		aggregations: ['rate'],
		read: (readAggregation) => readAggregation('rate'),
	},
	ingestion_rate: {
		aggregations: ['rate'],
		read: (readAggregation) => readAggregation('rate'),
	},
	avg_msg_size: {
		aggregations: ['avgBodySize'],
		read: (readAggregation) => readAggregation('avgBodySize'),
	},
	byte_rate: {
		aggregations: ['bodySizeRate'],
		read: (readAggregation) => readAggregation('bodySizeRate'),
	},
};

const getSpanAggregations = (spec: KafkaTableSpec): SpanAggregation[] => [
	...new Set(
		spec.values.flatMap((column) => VALUE_COLUMNS[column].aggregations),
	),
];

const getFilterExpression = ({ kind, filters }: KafkaTableSpec): string =>
	[
		`kind_string = ${formatValueForExpression(kind)}`,
		`messaging.system = 'kafka'`,
		...(Object.keys(filters) as KafkaGroupColumn[]).flatMap((column) => {
			const value = filters[column];
			return value
				? [`${GROUP_COLUMN_KEYS[column]} = ${formatValueForExpression(value)}`]
				: [];
		}),
	].join(' AND ');

const getMetricQuery = (
	join: KafkaMetricJoin,
): Querybuildertypesv5QueryEnvelopeDTO => ({
	type: Querybuildertypesv5QueryEnvelopeBuilderDTOType.builder_query,
	spec: {
		name: METRIC_QUERY,
		signal: MetricSignal.metrics,
		aggregations: [
			{
				metricName: join.metricName,
				timeAggregation: MetrictypesTimeAggregationDTO.avg,
				spaceAggregation: MetrictypesSpaceAggregationDTO.avg,
				reduceTo: Querybuildertypesv5ReduceToDTO.avg,
			},
		],
		groupBy: Object.values(join.labels).map((name) => ({ name })),
	},
});

export const getKafkaTableRequest = (
	spec: KafkaTableSpec,
	startMs: number,
	endMs: number,
): Querybuildertypesv5QueryRangeRequestDTO => {
	const { order, metricJoin } = spec;
	const queries: Querybuildertypesv5QueryEnvelopeDTO[] = [
		{
			type: Querybuildertypesv5QueryEnvelopeBuilderDTOType.builder_query,
			spec: {
				name: SPAN_QUERY,
				signal: TraceSignal.traces,
				filter: { expression: getFilterExpression(spec) },
				groupBy: spec.groupBy.map((column) => ({
					name: GROUP_COLUMN_KEYS[column],
				})),
				aggregations: getSpanAggregations(spec).map((aggregation) => ({
					expression: SPAN_AGGREGATION_EXPRESSIONS[aggregation],
				})),
				order: order && [
					{
						key: {
							name:
								order.by === 'throughput'
									? SPAN_AGGREGATION_EXPRESSIONS.rate
									: GROUP_COLUMN_KEYS[order.by],
						},
						direction: order.direction,
					},
				],
			},
		},
	];

	if (metricJoin) {
		queries.push(getMetricQuery(metricJoin));
	}

	return {
		schemaVersion: 'v1',
		start: Math.floor(startMs),
		end: Math.floor(endMs),
		requestType: Querybuildertypesv5RequestTypeDTO.scalar,
		compositeQuery: { queries },
	};
};

const getJoinKey = (values: string[]): string => JSON.stringify(values);

const getMetricValues = (
	join: KafkaMetricJoin,
	result: Querybuildertypesv5ScalarDataDTO | undefined,
): Map<string, number> => {
	const columns = result?.columns ?? [];
	const labelIndexes = Object.values(join.labels).map((label) =>
		columns.findIndex(
			(column) =>
				column.columnType === Querybuildertypesv5ColumnTypeDTO.group &&
				column.name === label,
		),
	);
	const valueIndex = columns.findIndex(
		(column) =>
			column.columnType === Querybuildertypesv5ColumnTypeDTO.aggregation,
	);

	return new Map(
		(result?.data ?? []).map((row) => [
			getJoinKey(labelIndexes.map((index) => toGroupText(row[index]))),
			toFiniteNumber(row[valueIndex]),
		]),
	);
};

export const getKafkaTableRows = (
	spec: KafkaTableSpec,
	results: Querybuildertypesv5ScalarDataDTO[],
): RowData[] => {
	const spanResult = results.find((result) => result.queryName === SPAN_QUERY);
	const columns = spanResult?.columns ?? [];
	const aggregations = getSpanAggregations(spec);
	const { metricJoin } = spec;
	const metricValues =
		metricJoin &&
		getMetricValues(
			metricJoin,
			results.find((result) => result.queryName === METRIC_QUERY),
		);

	const groupIndexes = spec.groupBy.map((groupColumn) =>
		columns.findIndex(
			(column) =>
				column.columnType === Querybuildertypesv5ColumnTypeDTO.group &&
				column.name === GROUP_COLUMN_KEYS[groupColumn],
		),
	);
	const aggregationIndexes = aggregations.map((_aggregation, index) =>
		columns.findIndex(
			(column) =>
				column.columnType === Querybuildertypesv5ColumnTypeDTO.aggregation &&
				column.aggregationIndex === index,
		),
	);

	return (spanResult?.data ?? []).map((row, rowIndex): RowData => {
		const groupValues = Object.fromEntries(
			spec.groupBy.map((column, index) => [
				column,
				toGroupText(row[groupIndexes[index]]),
			]),
		) as Record<KafkaGroupColumn, string>;
		const readAggregation: ReadAggregation = (aggregation) =>
			toFiniteNumber(row[aggregationIndexes[aggregations.indexOf(aggregation)]]);
		const values = Object.fromEntries(
			spec.values.map((column) => [
				column,
				VALUE_COLUMNS[column].read(readAggregation),
			]),
		);
		const joined =
			metricJoin &&
			metricValues?.get(
				getJoinKey(
					(Object.keys(metricJoin.labels) as KafkaGroupColumn[]).map(
						(column) => groupValues[column] ?? '',
					),
				),
			);

		return {
			key: rowIndex,
			...groupValues,
			...values,
			...(metricJoin && {
				[metricJoin.column]: joined ?? metricJoin.missingValue,
			}),
		};
	});
};

export const getKafkaTableColumns = ({
	groupBy,
	values,
	metricJoin,
}: KafkaTableSpec): string[] => {
	const joined = metricJoin ? [metricJoin.column] : [];
	return metricJoin?.beforeValues
		? [...groupBy, ...joined, ...values]
		: [...groupBy, ...values, ...joined];
};

/** A value cell to 3 decimals; a join's `n/a` fallback passes through. */
export const formatKafkaValueCell = (value: number | string): string =>
	typeof value === 'number' ? value.toFixed(3) : value;
