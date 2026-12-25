import { ReactNode } from 'react';
import { Tooltip } from '@signozhq/ui/tooltip';
import { Progress } from '@signozhq/ui/progress';
import type { TableColumnDef } from 'components/TanStackTableView';
import { combineInitialAndUserExpression } from 'components/QueryBuilderV2/QueryV2/QuerySearch/utils';
import { formatValueForExpression } from 'components/QueryBuilderV2/utils';
import { PANEL_TYPES } from 'constants/queryBuilder';
import { REACT_QUERY_KEY } from 'constants/reactQueryKeys';
import { getWidgetQueryBuilder } from 'container/MetricsApplication/MetricsApplication.factory';
import { convertNanoToMilliseconds } from 'container/MetricsExplorer/Summary/utils';
import dayjs from 'dayjs';
import { GetQueryResultsProps } from 'lib/dashboard/getQueryResults';
import { cloneDeep } from 'lodash-es';
import { ArrowUpDown, Info } from '@signozhq/icons';
import { getWidgetQuery } from 'pages/MessagingQueues/MQDetails/MetricPage/MetricPageUtil';
import { Widgets } from 'types/api/widgets/widget';
import {
	BaseAutocompleteData,
	DataTypes,
} from 'types/api/queryBuilder/queryAutocompleteResponse';
import {
	IBuilderQuery,
	TagFilterItem,
} from 'types/api/queryBuilder/queryBuilderData';
import {
	ColumnDescriptor,
	QueryRangePayloadV5,
	ScalarData,
} from 'types/api/v5/queryRange';
import { QueryData } from 'types/api/widgets/getQuery';
import { EQueryType } from 'types/common/dashboard';
import { DataSource, ReduceOperators } from 'types/common/queryBuilder';
import { v4 } from 'uuid';

import { domainNameKey } from './constants';
import { SPAN_ATTRIBUTES } from './Explorer/Domains/DomainDetails/constants';
import { APIDomainsRowData, APIMonitoringResponseColumn } from './types';

function metricProgressColor(
	percent: number,
): 'success' | 'warning' | 'highlight-danger' {
	if (percent >= 90) {
		return 'highlight-danger';
	}
	if (percent >= 60) {
		return 'warning';
	}
	return 'success';
}

export const isEmptyFilterValue = (value: unknown): boolean =>
	value === '' || value === null || value === undefined || value === 'n/a';
/**
 * Returns '-' if value is empty, otherwise returns value as string
 */
export const getDisplayValue = (value: unknown): string =>
	isEmptyFilterValue(value) ? '-' : String(value);

export const getDomainNameFilterExpression = (domainName: string): string =>
	`${SPAN_ATTRIBUTES.SERVER_NAME} = ${formatValueForExpression(domainName)}`;

export const clientKindExpression = "kind_string = 'Client'";

export const getHttpUrlExpression = (endPointName: string): string =>
	endPointName
		? `${SPAN_ATTRIBUTES.HTTP_URL} = ${formatValueForExpression(endPointName, '=')}`
		: '';

// The domain (and endpoint) the drawer is locked to, built from the same
// expressions as the requests' filters so the chip shows what runs.
export const getDomainScopeExpression = (
	domainName: string,
	endPointName = '',
): string =>
	[
		clientKindExpression,
		getDomainNameFilterExpression(domainName),
		getHttpUrlExpression(endPointName),
	]
		.filter(Boolean)
		.join(' AND ');

export const getLastUsedRelativeTime = (lastRefresh: number): string => {
	const currentTime = dayjs();

	const secondsDiff = currentTime.diff(lastRefresh, 'seconds');

	const minutedDiff = currentTime.diff(lastRefresh, 'minutes');
	const hoursDiff = currentTime.diff(lastRefresh, 'hours');
	const daysDiff = currentTime.diff(lastRefresh, 'days');
	const monthsDiff = currentTime.diff(lastRefresh, 'months');

	if (monthsDiff > 0) {
		return `${monthsDiff} ${monthsDiff === 1 ? 'month' : 'months'} ago`;
	}

	if (daysDiff > 0) {
		return `${daysDiff} ${daysDiff === 1 ? 'day' : 'days'} ago`;
	}

	if (hoursDiff > 0) {
		return `${hoursDiff}h ago`;
	}

	if (minutedDiff > 0) {
		return `${minutedDiff}m ago`;
	}

	return `${secondsDiff}s ago`;
};

export type SortableColumn<TData> = TableColumnDef<TData> & {
	compare?: (a: TData, b: TData) => number;
};

const STATIC_COLUMN = {
	enableMove: false,
	enableResize: false,
	enableRemove: false,
	canBeHidden: false,
};

// Rename this to a proper name
export const columnsConfig: SortableColumn<APIDomainsRowData>[] = [
	{
		...STATIC_COLUMN,
		id: 'domainName',
		accessorKey: 'domainName',
		header: () => <div className="domain-list-name-col-header">Domain</div>,
		width: { default: '23.7%', min: 190 },
		cell: ({ row: { domainName } }): React.ReactNode => (
			<div className="domain-list-name-col-value">{domainName}</div>
		),
	},
	{
		...STATIC_COLUMN,
		id: 'endpointCount',
		accessorKey: 'endpointCount',
		header: () => <div>Endpoints in use</div>,
		width: { default: '14.2%', min: 170 },
		cell: ({ row }): React.ReactNode => (
			<div className="api-monitoring-cell-right">{row.endpointCount}</div>
		),
		enableSort: true,
		compare: (rowA: APIDomainsRowData, rowB: APIDomainsRowData): number => {
			const endpointA =
				rowA.endpointCount === '-' || rowA.endpointCount === 'n/a'
					? ''
					: rowA.endpointCount;
			const endpointB =
				rowB.endpointCount === '-' || rowB.endpointCount === 'n/a'
					? ''
					: rowB.endpointCount;

			// Handle cases where one or both values are empty
			if (!endpointA && !endpointB) {
				return 0;
			}
			if (!endpointA) {
				return 1;
			}
			if (!endpointB) {
				return -1;
			}

			return Number(endpointA) - Number(endpointB);
		},
	},
	{
		...STATIC_COLUMN,
		id: 'lastUsed',
		accessorKey: 'lastUsed',
		header: () => <div>Last used</div>,
		width: { default: '14.2%', min: 130 },
		cell: ({ row: { lastUsed } }): React.ReactNode => (
			<div className="api-monitoring-cell-right">
				{lastUsed === 'n/a' || lastUsed === '-'
					? '-'
					: getLastUsedRelativeTime(new Date(lastUsed).getTime())}
			</div>
		),
		enableSort: true,
		compare: (rowA: APIDomainsRowData, rowB: APIDomainsRowData): number => {
			const dateA =
				rowA.lastUsed === '-' || rowA.lastUsed === 'n/a'
					? new Date(0).toISOString()
					: rowA.lastUsed;
			const dateB =
				rowB.lastUsed === '-' || rowB.lastUsed === 'n/a'
					? new Date(0).toISOString()
					: rowB.lastUsed;

			return new Date(dateB).getTime() - new Date(dateA).getTime();
		},
	},
	{
		...STATIC_COLUMN,
		id: 'rate',
		accessorKey: 'rate',
		header: () => (
			<div>
				Rate <span className="round-metric-tag">ops/s</span>
			</div>
		),
		width: { default: '14.2%', min: 140 },
		cell: ({ row }): React.ReactNode => (
			<div className="api-monitoring-cell-right">{row.rate}</div>
		),
		enableSort: true,
		compare: (rowA: APIDomainsRowData, rowB: APIDomainsRowData): number => {
			const rateA = rowA.rate === '-' || rowA.rate === 'n/a' ? 0 : rowA.rate;
			const rateB = rowB.rate === '-' || rowB.rate === 'n/a' ? 0 : rowB.rate;
			return Number(rateA) - Number(rateB);
		},
	},
	{
		...STATIC_COLUMN,
		id: 'errorRate',
		accessorKey: 'errorRate',
		header: () => (
			<div>
				Error <span className="round-metric-tag">%</span>
			</div>
		),
		width: { default: '14.2%', min: 170 },
		cell: ({ row: { errorRate } }): React.ReactNode => {
			const errorRateValue =
				errorRate === 'n/a' || errorRate === '-' ? 0 : errorRate;
			return (
				<div className="api-monitoring-cell-right">
					<div className="progress-bar error-rate">
						<Progress
							percent={Number((errorRateValue as number).toFixed(2))}
							showInfo
							color={metricProgressColor(
								Number((errorRateValue as number).toFixed(2)),
							)}
						/>
					</div>
				</div>
			);
		},
		enableSort: true,
		compare: (rowA: APIDomainsRowData, rowB: APIDomainsRowData): number => {
			const errorRateA =
				rowA.errorRate === '-' || rowA.errorRate === 'n/a' ? 0 : rowA.errorRate;
			const errorRateB =
				rowB.errorRate === '-' || rowB.errorRate === 'n/a' ? 0 : rowB.errorRate;

			return Number(errorRateA) - Number(errorRateB);
		},
	},
	{
		...STATIC_COLUMN,
		id: 'latency',
		accessorKey: 'latency',
		header: () => (
			<div>
				Avg. Latency <span className="round-metric-tag">ms</span>
			</div>
		),
		width: { default: '14.2%', min: 190 },
		cell: ({ row }): React.ReactNode => (
			<div className="api-monitoring-cell-right">{row.latency}</div>
		),
		enableSort: true,
		compare: (rowA: APIDomainsRowData, rowB: APIDomainsRowData): number => {
			const latencyA =
				rowA.latency === '-' || rowA.latency === 'n/a' ? 0 : rowA.latency;
			const latencyB =
				rowB.latency === '-' || rowB.latency === 'n/a' ? 0 : rowB.latency;

			return Number(latencyA) - Number(latencyB);
		},
	},
];

export const formatDataForTable = (
	data: string[][],
	columns: APIMonitoringResponseColumn[],
): APIDomainsRowData[] => {
	const indexMap = columns.reduce(
		(acc, column, index) => {
			if (column.name === domainNameKey) {
				acc[column.name] = index;
			} else {
				acc[column.queryName] = index;
			}
			return acc;
		},
		{} as Record<string, number>,
	);

	return data.map((row) => {
		const rowData: APIDomainsRowData = {
			key: v4(),
			domainName: row[indexMap[domainNameKey]],
			endpointCount:
				row[indexMap.endpoints] === 'n/a' || row[indexMap.endpoints] === undefined
					? 0
					: row[indexMap.endpoints],
			rate:
				row[indexMap.rps] === 'n/a' || row[indexMap.rps] === undefined
					? '-'
					: row[indexMap.rps],
			errorRate:
				row[indexMap.error_rate] === 'n/a' || row[indexMap.error_rate] === undefined
					? 0
					: row[indexMap.error_rate],
			latency:
				row[indexMap.p99] === 'n/a' || row[indexMap.p99] === undefined
					? '-'
					: Math.round(Number(row[indexMap.p99]) / 1000000),
			lastUsed:
				row[indexMap.lastseen] === 'n/a' || row[indexMap.lastseen] === undefined
					? '-'
					: new Date(row[indexMap.lastseen]).toISOString(),
		};
		return rowData;
	});
};

const urlExpression = `${SPAN_ATTRIBUTES.HTTP_URL} EXISTS`;

export const getDomainMetricsQueryPayload = (
	domainName: string,
	start: number,
	end: number,
	filterExpression: string,
): GetQueryResultsProps[] => [
	{
		selectedTime: 'GLOBAL_TIME',
		graphType: PANEL_TYPES.TABLE,
		query: {
			builder: {
				queryData: [
					{
						dataSource: DataSource.TRACES,
						queryName: 'A',
						aggregateOperator: 'count',
						aggregations: [
							{
								expression: 'count()',
							},
						],
						timeAggregation: 'rate',
						spaceAggregation: 'sum',
						functions: [],
						filter: {
							expression: combineInitialAndUserExpression(
								`${getDomainNameFilterExpression(domainName)} AND ${urlExpression}`,
								filterExpression,
							),
						},
						expression: 'A',
						disabled: false,
						stepInterval: 60,
						having: [],
						limit: null,
						orderBy: [],
						groupBy: [],
						legend: '',
						reduceTo: ReduceOperators.AVG,
					},
					{
						dataSource: DataSource.TRACES,
						queryName: 'B',
						aggregateOperator: 'p99',
						aggregations: [
							{
								expression: 'p99(duration_nano)',
							},
						],
						timeAggregation: 'p99',
						spaceAggregation: 'sum',
						functions: [],
						filter: {
							expression: combineInitialAndUserExpression(
								`${getDomainNameFilterExpression(domainName)}`,
								filterExpression,
							),
						},
						expression: 'B',
						disabled: false,
						stepInterval: 60,
						having: [],
						limit: null,
						orderBy: [],
						groupBy: [],
						legend: '',
						reduceTo: ReduceOperators.AVG,
					},
					{
						dataSource: DataSource.TRACES,
						queryName: 'C',
						aggregateOperator: 'count',
						aggregations: [
							{
								expression: 'count()',
							},
						],
						timeAggregation: 'count',
						spaceAggregation: 'sum',
						functions: [],
						filter: {
							expression: combineInitialAndUserExpression(
								`${getDomainNameFilterExpression(domainName)} AND has_error = true`,
								filterExpression,
							),
						},
						expression: 'C',
						disabled: true,
						stepInterval: 60,
						having: [],
						limit: null,
						orderBy: [],
						groupBy: [],
						legend: '',
						reduceTo: ReduceOperators.AVG,
					},
					{
						dataSource: DataSource.TRACES,
						queryName: 'D',
						aggregateOperator: 'max',
						aggregations: [
							{
								expression: 'max(timestamp)',
							},
						],
						timeAggregation: 'max',
						spaceAggregation: 'sum',
						functions: [],
						filter: {
							expression: combineInitialAndUserExpression(
								`${getDomainNameFilterExpression(domainName)}`,
								filterExpression,
							),
						},
						expression: 'D',
						disabled: false,
						stepInterval: 60,
						having: [],
						limit: null,
						orderBy: [],
						groupBy: [],
						legend: '',
						reduceTo: ReduceOperators.AVG,
					},
				],
				queryFormulas: [
					{
						queryName: 'F1',
						expression: '(C/A)*100',
						disabled: false,
						legend: '',
					},
				],
				queryTraceOperator: [],
			},
			clickhouse_sql: [
				{
					disabled: false,
					legend: '',
					name: 'A',
					query: '',
				},
			],
			id: '315b15fa-ff0c-442f-89f8-2bf4fb1af2f2',
			promql: [
				{
					disabled: false,
					legend: '',
					name: 'A',
					query: '',
				},
			],
			queryType: EQueryType.QUERY_BUILDER,
		},
		variables: {},
		formatForWeb: true,
		start,
		end,
		step: 60,
	},
];

export interface DomainMetricsData {
	endpointCount: number | string;
	latency: number | string;
	errorRate: number | string;
	lastUsed: number | string;
}

export interface DomainMetricsResponseRow {
	data: {
		A: number | string;
		B: number | string;
		D: number | string;
		F1: number | string;
	};
}

export const formatDomainMetricsDataForTable = (
	row: DomainMetricsResponseRow | undefined,
): DomainMetricsData => {
	if (!row) {
		return {
			endpointCount: '-',
			latency: '-',
			errorRate: '-',
			lastUsed: '-',
		};
	}

	const dataMap = row.data;
	// Convert nanoseconds to milliseconds for latency (only if valid)
	const latencyInMs = !isEmptyFilterValue(dataMap.B)
		? convertNanoToMilliseconds(Number(dataMap.B))
		: undefined;

	// Convert nanoseconds to milliseconds for timestamp, then format (only if valid)
	const lastUsedFormatted = !isEmptyFilterValue(dataMap.D)
		? getLastUsedRelativeTime(new Date(dataMap.D as string).getTime())
		: undefined;

	return {
		endpointCount: getDisplayValue(dataMap.A),
		latency: getDisplayValue(latencyInMs),
		errorRate: getDisplayValue(dataMap.F1),
		lastUsed: getDisplayValue(lastUsedFormatted),
	};
};

// Rename this to a proper name
const defaultGroupBy = [
	{
		dataType: DataTypes.String,
		isColumn: false,
		isJSON: false,
		key: SPAN_ATTRIBUTES.HTTP_URL,
		type: 'attribute',
	},
	// {
	// 	key: SPAN_ATTRIBUTES.SERVER_PORT,
	// 	dataType: DataTypes.Float64,
	// 	type: 'tag',
	// 	isColumn: false,
	// 	isJSON: false,
	// },
];

function buildFilterExpression(
	domainName: string,
	filterExpression: string,
	showStatusCodeErrors: boolean,
): string {
	const baseFilterParts = [
		`kind_string = 'Client'`,
		`${SPAN_ATTRIBUTES.HTTP_URL} EXISTS`,
		`${SPAN_ATTRIBUTES.SERVER_NAME} = '${domainName}'`,
		`has_error = true`,
	];
	if (showStatusCodeErrors) {
		baseFilterParts.push('status_message EXISTS');
	}
	return combineInitialAndUserExpression(
		baseFilterParts.join(' AND '),
		filterExpression,
	);
}

export const getTopErrorsQueryPayload = (
	domainName: string,
	start: number,
	end: number,
	filterExpression: string,
	showStatusCodeErrors = true,
): QueryRangePayloadV5 => {
	const combinedExpression = buildFilterExpression(
		domainName,
		filterExpression,
		showStatusCodeErrors,
	);

	return {
		schemaVersion: 'v1',
		start,
		end,
		requestType: 'scalar',
		compositeQuery: {
			queries: [
				{
					type: 'builder_query',
					spec: {
						name: 'A',
						signal: 'traces',
						stepInterval: 60,
						disabled: false,
						aggregations: [{ expression: 'count()' }],
						filter: { expression: combinedExpression },
						groupBy: [
							{
								name: SPAN_ATTRIBUTES.HTTP_URL,
								fieldDataType: 'string',
								fieldContext: 'attribute',
							},
							{
								name: 'response_status_code',
								fieldDataType: 'string',
								fieldContext: 'span',
							},
							{
								name: 'status_message',
								fieldDataType: 'string',
								fieldContext: 'span',
							},
						],
						limit: 10,
						order: [
							{
								key: {
									name: 'count()',
								},
								direction: 'desc',
							},
						],
					},
				},
			],
		},
		formatOptions: { formatTableResultForUI: true, fillGaps: false },
		variables: {},
	};
};

export const extractPortAndEndpoint = (
	url: string,
): { port: string; endpoint: string } => {
	try {
		// Create a URL object to parse the URL
		const parsedUrl = new URL(url);

		// Extract the port (will be empty string if not specified)
		const port = parsedUrl.port || '-';

		// Extract the pathname (endpoint) + query params
		const endpoint = parsedUrl.pathname + parsedUrl.search;

		return { port, endpoint };
	} catch (error) {
		// If URL parsing fails, return default values
		return { port: '-', endpoint: url };
	}
};

export type TopErrorsResponseRow = ScalarData;

export interface TopErrorsTableRowData {
	key: string;
	endpointName: string;
	statusCode: string;
	statusMessage: string;
	count: string;
}

export const formatTopErrorsDataForTable = (
	scalarResult: TopErrorsResponseRow | undefined,
): TopErrorsTableRowData[] => {
	if (!scalarResult?.data) {
		return [];
	}

	const columns = scalarResult.columns || [];
	const rows = scalarResult.data || [];

	return rows.map((rowData: unknown[]) => {
		const rowObj: Record<string, unknown> = {};
		columns.forEach((col: ColumnDescriptor, index: number) => {
			rowObj[col.name] = rowData[index];
		});

		return {
			key: v4(),
			endpointName: getDisplayValue(rowObj[SPAN_ATTRIBUTES.HTTP_URL]),
			statusCode: getDisplayValue(rowObj[SPAN_ATTRIBUTES.RESPONSE_STATUS_CODE]),
			statusMessage: getDisplayValue(rowObj.status_message),
			count: getDisplayValue(rowObj.__result_0),
		};
	});
};

export const getTopErrorsCoRelationQueryFilters = (
	domainName: string,
	endPointName: string,
	statusCode: string,
): IBuilderQuery['filters'] => {
	const items: TagFilterItem[] = [
		{
			id: 'ea16470b',
			key: {
				key: SPAN_ATTRIBUTES.HTTP_URL,
				dataType: DataTypes.String,
				type: 'tag',
				id: `${SPAN_ATTRIBUTES.HTTP_URL}--string--tag--false`,
			},
			op: '=',
			value: endPointName,
		},
		{
			id: 'b0ef3799',
			key: {
				key: 'has_error',
				dataType: DataTypes.bool,
				type: '',
			},
			op: '=',
			value: 'true',
		},
		{
			id: 'e8a043b7',
			key: {
				key: SPAN_ATTRIBUTES.SERVER_NAME,
				dataType: DataTypes.String,
				type: '',
			},
			op: '=',
			value: domainName,
		},
	];

	if (statusCode !== '-') {
		items.push({
			id: 'f6891e27',
			key: {
				key: 'response_status_code',
				dataType: DataTypes.String,
				type: '',
				id: 'response_status_code--string----true',
			},
			op: '=',
			value: statusCode,
		});
	}

	return {
		items,
		op: 'AND',
	};
};

export const getTopErrorsColumnsConfig =
	(): SortableColumn<TopErrorsTableRowData>[] => [
		{
			...STATIC_COLUMN,
			id: 'endpointName',
			accessorKey: 'endpointName',
			header: () => <div className="endpoint-name-header">Endpoint</div>,
			width: { default: '30%' },
			cell: ({ row }): React.ReactNode => {
				const { endpoint } = extractPortAndEndpoint(row.endpointName);
				return (
					<Tooltip title="Click to open traces">
						<div className="endpoint-name-value">{endpoint}</div>
					</Tooltip>
				);
			},
		},
		{
			...STATIC_COLUMN,
			id: 'statusCode',
			accessorKey: 'statusCode',
			header: () => <div className="column-header">Status code</div>,
			width: { default: '20%' },
			cell: ({ row }): React.ReactNode => (
				<div className="api-monitoring-cell-right">{row.statusCode}</div>
			),
		},
		{
			...STATIC_COLUMN,
			id: 'statusMessage',
			accessorKey: 'statusMessage',
			header: () => <div className="column-header">Status message</div>,
			width: { default: '32%' },
			cell: ({ row }): React.ReactNode => (
				<div className="api-monitoring-cell-right">{row.statusMessage}</div>
			),
		},
		{
			...STATIC_COLUMN,
			id: 'count',
			accessorKey: 'count',
			header: () => <div>Count</div>,
			width: { default: '18%' },
			cell: ({ row }): React.ReactNode => (
				<div className="api-monitoring-cell-right">{row.count}</div>
			),
		},
	];

// First query payload for endpoint metrics
// Second query payload for endpoint status code table
// Third query payload for endpoint dependant services
// Fourth query payload for endpoint response status count bar chart
// Fifth query payload for endpoint response status code latency bar chart
export const getEndPointDetailsQueryPayload = (
	domainName: string,
	start: number,
	end: number,
	filterExpression: string,
): GetQueryResultsProps[] => [
	{
		selectedTime: 'GLOBAL_TIME',
		graphType: PANEL_TYPES.TABLE,
		query: {
			builder: {
				queryData: [
					{
						aggregations: [
							{
								expression: 'rate()',
							},
						],
						aggregateOperator: 'rate',
						dataSource: DataSource.TRACES,
						disabled: false,
						expression: 'A',
						filter: {
							expression: combineInitialAndUserExpression(
								`${getDomainNameFilterExpression(
									domainName,
								)} AND ${clientKindExpression}`,
								filterExpression,
							),
						},
						functions: [],
						groupBy: [],
						having: [],
						legend: 'Rate',
						limit: null,
						orderBy: [],
						queryName: 'A',
						reduceTo: ReduceOperators.AVG,
						spaceAggregation: 'sum',
						stepInterval: 60,
						timeAggregation: 'rate',
					},
					{
						aggregations: [
							{
								expression: 'p99(duration_nano)',
							},
						],
						aggregateOperator: 'p99',
						dataSource: DataSource.TRACES,
						disabled: false,
						expression: 'B',
						filter: {
							expression: combineInitialAndUserExpression(
								`${getDomainNameFilterExpression(
									domainName,
								)} AND ${clientKindExpression}`,
								filterExpression,
							),
						},
						functions: [],
						groupBy: [],
						having: [],
						legend: 'P99',
						limit: null,
						orderBy: [],
						queryName: 'B',
						reduceTo: ReduceOperators.AVG,
						spaceAggregation: 'sum',
						stepInterval: 60,
						timeAggregation: 'p99',
					},
					{
						aggregations: [
							{
								expression: 'count(span_id)',
							},
						],
						aggregateOperator: 'count',
						dataSource: DataSource.TRACES,
						disabled: true,
						expression: 'C',
						filter: {
							expression: combineInitialAndUserExpression(
								`${getDomainNameFilterExpression(
									domainName,
								)} AND ${clientKindExpression} AND has_error = true`,
								filterExpression,
							),
						},
						functions: [],
						groupBy: [],
						having: [],
						legend: '',
						limit: null,
						orderBy: [],
						queryName: 'C',
						reduceTo: ReduceOperators.AVG,
						spaceAggregation: 'sum',
						stepInterval: 60,
						timeAggregation: 'count',
					},
					{
						aggregations: [
							{
								expression: 'max(timestamp)',
							},
						],
						aggregateOperator: 'max',
						dataSource: DataSource.TRACES,
						disabled: false,
						expression: 'D',
						filter: {
							expression: combineInitialAndUserExpression(
								`${getDomainNameFilterExpression(
									domainName,
								)} AND ${clientKindExpression}`,
								filterExpression,
							),
						},
						functions: [],
						groupBy: [],
						having: [],
						legend: 'Last seen',
						limit: null,
						orderBy: [],
						queryName: 'D',
						reduceTo: ReduceOperators.AVG,
						spaceAggregation: 'sum',
						stepInterval: 60,
						timeAggregation: 'max',
					},
					{
						aggregations: [
							{
								expression: 'count(span_id)',
							},
						],
						aggregateOperator: 'count',
						dataSource: DataSource.TRACES,
						disabled: true,
						expression: 'E',
						filter: {
							expression: combineInitialAndUserExpression(
								`${getDomainNameFilterExpression(
									domainName,
								)} AND ${clientKindExpression}`,
								filterExpression,
							),
						},
						functions: [],
						groupBy: [],
						having: [],
						legend: 'total',
						limit: null,
						orderBy: [],
						queryName: 'E',
						reduceTo: ReduceOperators.AVG,
						spaceAggregation: 'sum',
						stepInterval: 60,
						timeAggregation: 'count',
					},
				],
				queryFormulas: [
					{
						queryName: 'F1',
						expression: '(C/E)*100',
						disabled: false,
						legend: 'error percentage',
					},
				],
				queryTraceOperator: [],
			},
			clickhouse_sql: [
				{
					disabled: false,
					legend: '',
					name: 'A',
					query: '',
				},
			],
			id: '315b15fa-ff0c-442f-89f8-2bf4fb1af2f2',
			promql: [
				{
					disabled: false,
					legend: '',
					name: 'A',
					query: '',
				},
			],
			queryType: EQueryType.QUERY_BUILDER,
		},
		variables: {},
		formatForWeb: true,
		start,
		end,
		step: 60,
	},
	{
		selectedTime: 'GLOBAL_TIME',
		graphType: PANEL_TYPES.TABLE,
		query: {
			builder: {
				queryData: [
					{
						aggregations: [
							{
								expression: 'count(span_id)',
							},
						],
						aggregateOperator: 'count',
						dataSource: DataSource.TRACES,
						disabled: false,
						expression: 'A',
						filter: {
							expression: combineInitialAndUserExpression(
								`${getDomainNameFilterExpression(
									domainName,
								)} AND ${clientKindExpression} AND response_status_code EXISTS`,
								filterExpression,
							),
						},
						functions: [],
						groupBy: [
							{
								dataType: DataTypes.String,
								key: 'response_status_code',
								type: 'span',
							},
						],
						having: [],
						legend: 'number of calls',
						limit: null,
						orderBy: [],
						queryName: 'A',
						reduceTo: ReduceOperators.AVG,
						spaceAggregation: 'sum',
						stepInterval: 60,
						timeAggregation: 'count',
					},
					{
						aggregations: [
							{
								expression: 'p99(duration_nano)',
							},
						],
						aggregateOperator: 'p99',
						dataSource: DataSource.TRACES,
						disabled: false,
						expression: 'B',
						filter: {
							expression: combineInitialAndUserExpression(
								`${getDomainNameFilterExpression(
									domainName,
								)} AND ${clientKindExpression} AND response_status_code EXISTS`,
								filterExpression,
							),
						},
						functions: [],
						groupBy: [
							{
								dataType: DataTypes.String,
								key: 'response_status_code',
								type: 'span',
							},
						],
						having: [],
						legend: 'p99 latency',
						limit: null,
						orderBy: [],
						queryName: 'B',
						reduceTo: ReduceOperators.AVG,
						spaceAggregation: 'sum',
						stepInterval: 60,
						timeAggregation: 'p99',
					},
					{
						dataSource: DataSource.TRACES,
						queryName: 'C',
						aggregateOperator: 'rate',
						aggregations: [
							{
								expression: 'rate()',
							},
						],
						timeAggregation: 'rate',
						spaceAggregation: 'sum',
						functions: [],
						filter: {
							expression: combineInitialAndUserExpression(
								`${getDomainNameFilterExpression(
									domainName,
								)} AND ${clientKindExpression} AND response_status_code EXISTS`,
								filterExpression,
							),
						},
						expression: 'C',
						disabled: false,
						stepInterval: 60,
						having: [],
						limit: null,
						orderBy: [],
						groupBy: [
							{
								dataType: DataTypes.String,
								key: 'response_status_code',
								type: 'span',
								id: 'response_status_code--string----true',
							},
						],
						legend: 'rate',
						reduceTo: ReduceOperators.AVG,
					},
				],
				queryFormulas: [],
				queryTraceOperator: [],
			},
			clickhouse_sql: [
				{
					disabled: false,
					legend: '',
					name: 'A',
					query: '',
				},
			],
			id: '315b15fa-ff0c-442f-89f8-2bf4fb1af2f2',
			promql: [
				{
					disabled: false,
					legend: '',
					name: 'A',
					query: '',
				},
			],
			queryType: EQueryType.QUERY_BUILDER,
		},
		variables: {},
		formatForWeb: true,
		start,
		end,
		step: 60,
	},
	{
		selectedTime: 'GLOBAL_TIME',
		graphType: PANEL_TYPES.TABLE,
		query: {
			builder: {
				queryData: [
					{
						aggregations: [
							{
								expression: 'count(span_id)',
							},
						],
						aggregateOperator: 'count',
						dataSource: DataSource.TRACES,
						disabled: false,
						expression: 'A',
						filter: {
							expression: combineInitialAndUserExpression(
								`${getDomainNameFilterExpression(
									domainName,
								)} AND ${clientKindExpression}`,
								filterExpression,
							),
						},
						functions: [],
						groupBy: [
							{
								dataType: DataTypes.String,
								id: 'service.name--string--resource--true',
								key: 'service.name',
								type: 'resource',
							},
						],
						having: [],
						legend: 'count',
						limit: null,
						orderBy: [],
						queryName: 'A',
						reduceTo: ReduceOperators.AVG,
						spaceAggregation: 'sum',
						stepInterval: 60,
						timeAggregation: 'count',
					},
					{
						aggregations: [
							{
								expression: 'p99(duration_nano)',
							},
						],
						aggregateOperator: 'p99',
						dataSource: DataSource.TRACES,
						disabled: false,
						expression: 'B',
						filter: {
							expression: combineInitialAndUserExpression(
								`${getDomainNameFilterExpression(
									domainName,
								)} AND ${clientKindExpression}`,
								filterExpression,
							),
						},
						functions: [],
						groupBy: [
							{
								dataType: DataTypes.String,
								id: 'service.name--string--resource--true',
								key: 'service.name',
								type: 'resource',
							},
						],
						having: [],
						legend: 'p99 latency',
						limit: null,
						orderBy: [],
						queryName: 'B',
						reduceTo: ReduceOperators.AVG,
						spaceAggregation: 'sum',
						stepInterval: 60,
						timeAggregation: 'p99',
					},
					{
						aggregations: [
							{
								expression: 'rate()',
							},
						],
						aggregateOperator: 'rate',
						dataSource: DataSource.TRACES,
						disabled: false,
						expression: 'C',
						filter: {
							expression: combineInitialAndUserExpression(
								`${getDomainNameFilterExpression(
									domainName,
								)} AND ${clientKindExpression}`,
								filterExpression,
							),
						},
						functions: [],
						groupBy: [
							{
								dataType: DataTypes.String,
								id: 'service.name--string--resource--true',
								key: 'service.name',
								type: 'resource',
							},
						],
						having: [],
						legend: 'request per second',
						limit: null,
						orderBy: [],
						queryName: 'C',
						reduceTo: ReduceOperators.AVG,
						spaceAggregation: 'sum',
						stepInterval: 60,
						timeAggregation: 'rate',
					},
					{
						aggregations: [
							{
								expression: 'count(span_id)',
							},
						],
						aggregateOperator: 'count',
						dataSource: DataSource.TRACES,
						disabled: true,
						expression: 'D',
						filter: {
							expression: combineInitialAndUserExpression(
								`${getDomainNameFilterExpression(
									domainName,
								)} AND ${clientKindExpression} AND has_error = true`,
								filterExpression,
							),
						},
						functions: [],
						groupBy: [
							{
								dataType: DataTypes.String,
								id: 'service.name--string--resource--true',
								key: 'service.name',
								type: 'resource',
							},
						],
						having: [],
						legend: 'count',
						limit: null,
						orderBy: [],
						queryName: 'D',
						reduceTo: ReduceOperators.AVG,
						spaceAggregation: 'sum',
						stepInterval: 60,
						timeAggregation: 'count',
					},
				],
				queryFormulas: [
					{
						queryName: 'F1',
						expression: '(D/A)*100',
						disabled: false,
						legend: 'error percentage',
					},
				],
				queryTraceOperator: [],
			},
			clickhouse_sql: [
				{
					disabled: false,
					legend: '',
					name: 'A',
					query: '',
				},
			],
			id: '315b15fa-ff0c-442f-89f8-2bf4fb1af2f2',
			promql: [
				{
					disabled: false,
					legend: '',
					name: 'A',
					query: '',
				},
			],
			queryType: EQueryType.QUERY_BUILDER,
		},
		variables: {},
		formatForWeb: true,
		start,
		end,
		step: 60,
	},
	{
		selectedTime: 'GLOBAL_TIME',
		graphType: PANEL_TYPES.TIME_SERIES,
		query: {
			builder: {
				queryData: [
					{
						aggregations: [
							{
								expression: 'count()',
							},
						],
						aggregateOperator: 'count',
						dataSource: DataSource.TRACES,
						disabled: false,
						expression: 'A',
						filter: {
							expression: combineInitialAndUserExpression(
								`${getDomainNameFilterExpression(
									domainName,
								)} AND ${clientKindExpression}`,
								filterExpression,
							),
						},
						functions: [],
						groupBy: [
							{
								dataType: DataTypes.String,
								key: 'response_status_code',
								type: 'span',
							},
						],
						having: [],
						legend: '',
						limit: null,
						orderBy: [],
						queryName: 'A',
						reduceTo: ReduceOperators.AVG,
						spaceAggregation: 'sum',
						stepInterval: null,
						timeAggregation: 'rate',
					},
				],
				queryFormulas: [],
				queryTraceOperator: [],
			},
			clickhouse_sql: [
				{
					disabled: false,
					legend: '',
					name: 'A',
					query: '',
				},
			],
			id: '315b15fa-ff0c-442f-89f8-2bf4fb1af2f2',
			promql: [
				{
					disabled: false,
					legend: '',
					name: 'A',
					query: '',
				},
			],
			queryType: EQueryType.QUERY_BUILDER,
		},
		variables: {},
		formatForWeb: false,
		start,
		end,
		step: 60,
	},
	{
		selectedTime: 'GLOBAL_TIME',
		graphType: PANEL_TYPES.TIME_SERIES,
		query: {
			builder: {
				queryData: [
					{
						aggregations: [
							{
								expression: 'p99(duration_nano)',
							},
						],
						aggregateOperator: 'p99',
						dataSource: DataSource.TRACES,
						disabled: false,
						expression: 'A',
						filter: {
							expression: combineInitialAndUserExpression(
								`${getDomainNameFilterExpression(
									domainName,
								)} AND ${clientKindExpression}`,
								filterExpression,
							),
						},
						functions: [],
						groupBy: [
							{
								dataType: DataTypes.String,
								key: 'response_status_code',
								type: 'span',
							},
						],
						having: [],
						legend: '',
						limit: null,
						orderBy: [],
						queryName: 'A',
						reduceTo: ReduceOperators.AVG,
						spaceAggregation: 'sum',
						stepInterval: null,
						timeAggregation: 'p99',
					},
				],
				queryFormulas: [],
				queryTraceOperator: [],
			},
			clickhouse_sql: [
				{
					disabled: false,
					legend: '',
					name: 'A',
					query: '',
				},
			],
			id: '315b15fa-ff0c-442f-89f8-2bf4fb1af2f2',
			promql: [
				{
					disabled: false,
					legend: '',
					name: 'A',
					query: '',
				},
			],
			queryType: EQueryType.QUERY_BUILDER,
		},
		variables: {},
		formatForWeb: false,
		start,
		end,
		step: 60,
	},
];

export const getEndPointDropDownQueryPayload = (
	domainName: string,
	start: number,
	end: number,
	filterExpression: string,
): GetQueryResultsProps => ({
	selectedTime: 'GLOBAL_TIME',
	graphType: PANEL_TYPES.TABLE,
	query: {
		builder: {
			queryData: [
				{
					dataSource: DataSource.TRACES,
					queryName: 'A',
					aggregateOperator: 'count',
					aggregations: [
						{
							expression: 'count()',
						},
					],
					timeAggregation: 'count',
					spaceAggregation: 'sum',
					functions: [],
					filter: {
						expression: combineInitialAndUserExpression(
							`${getDomainNameFilterExpression(
								domainName,
							)} AND ${clientKindExpression} AND ${SPAN_ATTRIBUTES.HTTP_URL} EXISTS`,
							filterExpression,
						),
					},
					expression: 'A',
					disabled: false,
					stepInterval: null,
					having: [],
					legend: '',
					limit: null,
					orderBy: [],
					groupBy: [
						{
							key: SPAN_ATTRIBUTES.HTTP_URL,
							dataType: DataTypes.String,
							type: 'attribute',
						},
					],
					reduceTo: ReduceOperators.AVG,
				},
			],
			queryFormulas: [],
			queryTraceOperator: [],
		},
		clickhouse_sql: [
			{
				disabled: false,
				legend: '',
				name: 'A',
				query: '',
			},
		],
		id: '315b15fa-ff0c-442f-89f8-2bf4fb1af2f2',
		promql: [
			{
				disabled: false,
				legend: '',
				name: 'A',
				query: '',
			},
		],
		queryType: EQueryType.QUERY_BUILDER,
	},
	variables: {},
	formatForWeb: true,
	start,
	end,
	step: 60,
});

interface EndPointMetricsResponseRow {
	data: {
		A: number | string;
		B: number | string;
		C: number | string;
		D: number | string;
		F1: number | string;
	};
}

interface EndPointStatusCodeResponseRow {
	data: {
		response_status_code: string;
		A: number | string;
		B: number | string;
		C: number | string;
	};
}

interface EndPointMetricsData {
	key: string;
	rate: number | string;
	latency: number | string;
	errorRate: number | string;
	lastUsed: string;
}

export interface EndPointStatusCodeData {
	key: string;
	statusCode: string;
	count: number | string;
	rate: number | string;
	p99Latency: number | string;
}

export const getFormattedEndPointMetricsData = (
	data: EndPointMetricsResponseRow[],
): EndPointMetricsData => {
	if (!data || data.length === 0) {
		return {
			key: v4(),
			rate: '-',
			latency: '-',
			errorRate: 0,
			lastUsed: '-',
		};
	}

	const dataMap = data[0].data;

	// Convert nanoseconds to milliseconds for latency (only if valid)
	const latencyInMs = !isEmptyFilterValue(dataMap.B)
		? convertNanoToMilliseconds(Number(dataMap.B))
		: undefined;

	// Convert timestamp to relative time (only if valid)
	const lastUsedFormatted = !isEmptyFilterValue(data[0].data.D)
		? getLastUsedRelativeTime(new Date(data[0].data.D as string).getTime())
		: undefined;

	return {
		key: v4(),
		rate: getDisplayValue(dataMap.A),
		latency: getDisplayValue(latencyInMs),
		errorRate: getDisplayValue(dataMap.F1),
		lastUsed: getDisplayValue(lastUsedFormatted),
	};
};

export const getFormattedEndPointStatusCodeData = (
	data: EndPointStatusCodeResponseRow[],
): EndPointStatusCodeData[] => {
	if (!data) {
		return [];
	}
	return data.map((row) => ({
		key: v4(),
		statusCode: getDisplayValue(row.data.response_status_code),
		count: isEmptyFilterValue(row.data.A) ? '-' : (row.data.A as number),
		rate: isEmptyFilterValue(row.data.C) ? '-' : (row.data.C as number),
		p99Latency: isEmptyFilterValue(row.data.B)
			? '-'
			: Math.round(Number(row.data.B) / 1000000),
	}));
};

export const endPointStatusCodeColumns: SortableColumn<EndPointStatusCodeData>[] =
	[
		{
			...STATIC_COLUMN,
			id: 'statusCode',
			width: { default: '25%' },
			accessorKey: 'statusCode',
			header: () => <div className="status-code-header">STATUS CODE</div>,
			cell: ({ row: { statusCode: text } }): React.ReactNode => (
				<div className="status-code-value">{text}</div>
			),
			enableSort: true,
			compare: (a: EndPointStatusCodeData, b: EndPointStatusCodeData): number => {
				const statusCodeA =
					a.statusCode === '-' || a.statusCode === 'n/a' ? 0 : Number(a.statusCode);
				const statusCodeB =
					b.statusCode === '-' || b.statusCode === 'n/a' ? 0 : Number(b.statusCode);
				return statusCodeA - statusCodeB;
			},
		},
		{
			...STATIC_COLUMN,
			id: 'count',
			width: { default: '31%' },
			accessorKey: 'count',
			header: () => (
				<div className="column-header">
					NUMBER OF CALLS <ArrowUpDown size={14} />
				</div>
			),
			cell: ({ row }): React.ReactNode => (
				<div className="api-monitoring-cell-right">{row.count}</div>
			),
			enableSort: true,
			compare: (a: EndPointStatusCodeData, b: EndPointStatusCodeData): number => {
				const countA = a.count === '-' || a.count === 'n/a' ? 0 : Number(a.count);
				const countB = b.count === '-' || b.count === 'n/a' ? 0 : Number(b.count);
				return countA - countB;
			},
		},
		{
			...STATIC_COLUMN,
			id: 'rate',
			width: { default: '22%' },
			accessorKey: 'rate',
			header: () => 'RATE',
			cell: ({ row: { rate } }): React.ReactNode => (
				<div className="api-monitoring-cell-right">
					{<span>{rate !== '-' && rate !== 'n/a' ? `${rate}ops/sec` : '-'}</span>}
				</div>
			),
			enableSort: true,
			compare: (a: EndPointStatusCodeData, b: EndPointStatusCodeData): number => {
				const rateA = a.rate === '-' || a.rate === 'n/a' ? 0 : Number(a.rate);
				const rateB = b.rate === '-' || b.rate === 'n/a' ? 0 : Number(b.rate);
				return rateA - rateB;
			},
		},
		{
			...STATIC_COLUMN,
			id: 'p99Latency',
			width: { default: '22%' },
			accessorKey: 'p99Latency',
			header: () => 'P99 Latency',
			cell: ({ row: { p99Latency: latency } }): React.ReactNode => (
				<div className="api-monitoring-cell-right">
					{<span>{latency !== '-' ? `${latency}ms` : '-'}</span>}
				</div>
			),
			enableSort: true,
			compare: (a: EndPointStatusCodeData, b: EndPointStatusCodeData): number => {
				const p99LatencyA =
					a.p99Latency === '-' || a.p99Latency === 'n/a' ? 0 : Number(a.p99Latency);
				const p99LatencyB =
					b.p99Latency === '-' || b.p99Latency === 'n/a' ? 0 : Number(b.p99Latency);
				return p99LatencyA - p99LatencyB;
			},
		},
	];

export const statusCodeWidgetInfo = [
	{ yAxisUnit: 'calls' },
	{ yAxisUnit: 'ns' },
];

interface EndPointDropDownResponseRow {
	data: {
		[SPAN_ATTRIBUTES.HTTP_URL]?: string;
		A?: number;
	};
}

interface EndPointDropDownData {
	key: string;
	label: string;
	value: string;
}

export const getFormattedEndPointDropDownData = (
	data: EndPointDropDownResponseRow[],
): EndPointDropDownData[] => {
	if (!data) {
		return [];
	}
	return data.map((row) => ({
		key: v4(),
		label: row.data[SPAN_ATTRIBUTES.HTTP_URL] || '-',
		value: row.data[SPAN_ATTRIBUTES.HTTP_URL] || '-',
	}));
};

interface DependentServicesResponseRow {
	data: {
		['service.name']: string;
		A: number | string;
		B: number | string;
		C: number | string;
		F1: number | string;
	};
}

export interface ServiceData {
	serviceName: string;
	count: number | string;
	percentage: number | string;
}

export interface DependentServicesData {
	key: string;
	serviceData: ServiceData;
	latency: number | string;
	rate: number | string;
	errorPercentage: number | string;
}

// Discuss once about type safety of this function
export const getFormattedDependentServicesData = (
	data: DependentServicesResponseRow[],
): DependentServicesData[] => {
	if (!data) {
		return [];
	}
	const totalCount = data?.reduce((acc, row) => acc + Number(row.data.A), 0);
	return data?.map((row) => ({
		key: v4(),
		serviceData: {
			serviceName: getDisplayValue(row.data['service.name']),
			count: !isEmptyFilterValue(row.data.A) ? Number(row.data.A) : '-',
			percentage:
				totalCount > 0 && !isEmptyFilterValue(row.data.A)
					? Number(((Number(row.data.A) / totalCount) * 100).toFixed(2))
					: '-',
		},
		latency: !isEmptyFilterValue(row.data.B)
			? Math.round(Number(row.data.B) / 1000000)
			: '-',
		rate: getDisplayValue(row.data.C),
		errorPercentage: !isEmptyFilterValue(row.data.F1) ? row.data.F1 : '-',
	}));
};

export const dependentServicesColumns: SortableColumn<DependentServicesData>[] =
	[
		{
			...STATIC_COLUMN,
			id: 'serviceData',
			width: { default: '40%' },
			accessorKey: 'serviceData',
			header: () => (
				<span className="title-wrapper col-title">Dependent Services</span>
			),
			cell: ({ row: { serviceData } }): React.ReactNode => (
				<div className="top-services-item">
					<div className="top-services-item-progress">
						<div className="top-services-item-key">{serviceData.serviceName}</div>
						<div className="top-services-item-count">
							{serviceData.count !== '-' ? `${serviceData.count} Calls` : '-'}
						</div>
						<div
							className="top-services-item-progress-bar"
							style={{ width: `${serviceData.percentage}%` }}
						/>
					</div>
					<div className="top-services-item-percentage">
						{typeof serviceData.percentage === 'number'
							? `${serviceData.percentage.toFixed(2)}%`
							: '-'}
					</div>
				</div>
			),
			enableSort: true,
			compare: (a: DependentServicesData, b: DependentServicesData): number => {
				const countA =
					a.serviceData.count === '-' || a.serviceData.count === 'n/a'
						? 0
						: Number(a.serviceData.count);
				const countB =
					b.serviceData.count === '-' || b.serviceData.count === 'n/a'
						? 0
						: Number(b.serviceData.count);
				return countA - countB;
			},
		},
		{
			...STATIC_COLUMN,
			id: 'latency',
			width: { default: '20%' },
			accessorKey: 'latency',
			header: () => (
				<span className="top-services-item-latency-title col-title">
					AVG. LATENCY
				</span>
			),
			cell: ({ row: { latency } }): React.ReactNode => (
				<div className="top-services-item-latency">
					{latency !== '-' ? `${latency || '-'}ms` : '-'}
				</div>
			),
			enableSort: true,
			compare: (a: DependentServicesData, b: DependentServicesData): number => {
				const latencyA =
					a.latency === '-' || a.latency === 'n/a' ? 0 : Number(a.latency);
				const latencyB =
					b.latency === '-' || b.latency === 'n/a' ? 0 : Number(b.latency);
				return latencyA - latencyB;
			},
		},
		{
			...STATIC_COLUMN,
			id: 'errorPercentage',
			width: { default: '20%' },
			accessorKey: 'errorPercentage',
			header: () => (
				<span className="top-services-item-error-percentage-title col-title">
					ERROR %
				</span>
			),
			cell: ({ row: { errorPercentage } }): React.ReactNode => (
				<div className="api-monitoring-cell-center">
					{errorPercentage !== '-' ? (
						<div className="progress-bar error-rate">
							<Progress
								percent={Number(Number(errorPercentage).toFixed(2))}
								showInfo
								color={metricProgressColor(Number(Number(errorPercentage).toFixed(2)))}
							/>
						</div>
					) : (
						'-'
					)}
				</div>
			),
			enableSort: true,
			compare: (a: DependentServicesData, b: DependentServicesData): number => {
				const errorPercentageA =
					a.errorPercentage === '-' || a.errorPercentage === 'n/a'
						? 0
						: Number(a.errorPercentage);
				const errorPercentageB =
					b.errorPercentage === '-' || b.errorPercentage === 'n/a'
						? 0
						: Number(b.errorPercentage);
				return errorPercentageA - errorPercentageB;
			},
		},
		{
			...STATIC_COLUMN,
			id: 'rate',
			width: { default: '20%' },
			accessorKey: 'rate',
			header: () => (
				<span className="top-services-item-rate-title col-title">AVG. RATE</span>
			),
			cell: ({ row: { rate } }): React.ReactNode => (
				<div className="api-monitoring-cell-right">
					{
						<div className="top-services-item-rate">
							{rate !== '-' ? `${rate || '-'} ops/sec` : '-'}
						</div>
					}
				</div>
			),
			enableSort: true,
			compare: (a: DependentServicesData, b: DependentServicesData): number => {
				const rateA = a.rate === '-' || a.rate === 'n/a' ? 0 : Number(a.rate);
				const rateB = b.rate === '-' || b.rate === 'n/a' ? 0 : Number(b.rate);
				return rateA - rateB;
			},
		},
	];

const getStatusCodeClass = (statusCode: string): string => {
	const code = parseInt(statusCode, 10);

	if (Number.isNaN(code)) {
		return 'Other';
	}

	if (code >= 200 && code < 300) {
		return '200-299';
	}

	if (code >= 300 && code < 400) {
		return '300-399';
	}

	if (code >= 400 && code < 500) {
		return '400-499';
	}

	if (code >= 500 && code < 600) {
		return '500-599';
	}

	return 'Other';
};

export const groupStatusCodes = (
	seriesList: QueryData[],
	aggregationType: 'sum' | 'average' = 'sum',
	// eslint-disable-next-line sonarjs/cognitive-complexity
): QueryData[] => {
	if (!seriesList?.length) {
		return seriesList;
	}

	const result = cloneDeep(seriesList);

	// Group series by status code class
	const groupedSeries: Record<string, QueryData> = {};

	// Initialize timestamp map to track all timestamps across all series
	const allTimestamps = new Set<number>();

	// First pass: collect all series and timestamps
	result.forEach((series) => {
		const statusCode = series.metric?.response_status_code;
		if (!statusCode) {
			return;
		}

		const statusClass = getStatusCodeClass(statusCode);

		// Track all timestamps
		series.values.forEach((value) => {
			allTimestamps.add(Number(value[0]));
		});

		// Initialize or update the grouped series
		if (!groupedSeries[statusClass]) {
			groupedSeries[statusClass] = {
				metric: {
					response_status_code: statusClass,
				},
				values: [],
				queryName: series.queryName,
				legend: series.legend || statusClass,
			};
		}
	});

	// Create a sorted array of all timestamps
	const sortedTimestamps = Array.from(allTimestamps).sort((a, b) => a - b);
	// Initialize values and counters for each timestamp with zeros for each group
	const timestampValues: Record<string, Record<number, number>> = {};
	const timestampCounts: Record<string, Record<number, number>> = {};

	Object.keys(groupedSeries).forEach((group) => {
		timestampValues[group] = {};
		timestampCounts[group] = {};
		sortedTimestamps.forEach((timestamp) => {
			timestampValues[group][timestamp] = 0;
			timestampCounts[group][timestamp] = 0;
		});
	});

	// Second pass: aggregate values by status class and timestamp
	result.forEach((series) => {
		const statusCode = series.metric?.response_status_code;
		if (!statusCode) {
			return;
		}

		const statusClass = getStatusCodeClass(statusCode);

		series.values.forEach((value) => {
			const timestamp = value[0];
			const numValue = parseFloat(value[1]);
			if (!Number.isNaN(numValue)) {
				timestampValues[statusClass][timestamp] += numValue;
				timestampCounts[statusClass][timestamp] += 1;
			}
		});
	});

	// Convert aggregated values back to series format
	Object.keys(groupedSeries).forEach((group) => {
		groupedSeries[group].values = sortedTimestamps.map((timestamp) => {
			let finalValue: number;

			if (aggregationType === 'average' && timestampCounts[group][timestamp] > 0) {
				// Calculate average if aggregationType is average
				finalValue =
					timestampValues[group][timestamp] / timestampCounts[group][timestamp];
			} else {
				// Otherwise, use the sum
				finalValue = timestampValues[group][timestamp];
			}

			return [timestamp, finalValue.toString()];
		});
	});
	// Define the order of status code ranges
	const statusCodeOrder = ['200-299', '300-399', '400-499', '500-599', 'Other'];

	// Return the grouped series in the specified order
	return statusCodeOrder
		.filter((code) => groupedSeries[code]) // Only include codes that exist in the data
		.map((code) => groupedSeries[code]);
};

export const getStatusCodeBarChartWidgetData = (
	domainName: string,
	filterExpression: string,
): Widgets => ({
	query: {
		builder: {
			queryData: [
				{
					aggregateAttribute: {
						dataType: DataTypes.String,
						id: '------false',
						key: '',
						type: '',
					},
					aggregateOperator: 'count',
					dataSource: DataSource.TRACES,
					disabled: false,
					expression: 'A',
					filter: {
						expression: combineInitialAndUserExpression(
							getDomainNameFilterExpression(domainName),
							filterExpression,
						),
					},
					filters: { items: [], op: 'AND' },
					functions: [],
					groupBy: [],
					having: [],
					legend: '',
					limit: null,
					orderBy: [],
					queryName: 'A',
					reduceTo: ReduceOperators.AVG,
					spaceAggregation: 'sum',
					stepInterval: 60,
					timeAggregation: 'rate',
				},
			],
			queryFormulas: [],
			queryTraceOperator: [],
		},
		clickhouse_sql: [
			{
				disabled: false,
				legend: '',
				name: 'A',
				query: '',
			},
		],
		id: '315b15fa-ff0c-442f-89f8-2bf4fb1af2f2',
		promql: [
			{
				disabled: false,
				legend: '',
				name: 'A',
				query: '',
			},
		],
		queryType: EQueryType.QUERY_BUILDER,
	},
	description: '',
	id: '315b15fa-ff0c-442f-89f8-2bf4fb1af2f2',
	panelTypes: PANEL_TYPES.BAR,
	title: '',
	opacity: '',
	nullZeroValues: '',
	timePreferance: 'GLOBAL_TIME',
	softMin: null,
	softMax: null,
	selectedLogFields: null,
	selectedTracesFields: null,
});
interface EndPointStatusCodePayloadData {
	data: {
		result: QueryData[];
		newResult: any;
		resultType: string;
	};
}

export const getFormattedEndPointStatusCodeChartData = (
	data: EndPointStatusCodePayloadData,
	aggregationType: 'sum' | 'average' = 'sum',
): EndPointStatusCodePayloadData => {
	if (!data) {
		return {
			data: {
				result: [],
				newResult: [],
				resultType: 'matrix',
			},
		};
	}
	return {
		data: {
			result: groupStatusCodes(data?.data?.result, aggregationType),
			newResult: data?.data?.newResult,
			resultType: data?.data?.resultType,
		},
	};
};

export const END_POINT_DETAILS_QUERY_KEYS_ARRAY = [
	REACT_QUERY_KEY.GET_ENDPOINT_METRICS_DATA,
	REACT_QUERY_KEY.GET_ENDPOINT_STATUS_CODE_DATA,
	REACT_QUERY_KEY.GET_ENDPOINT_DEPENDENT_SERVICES_DATA,
	REACT_QUERY_KEY.GET_ENDPOINT_STATUS_CODE_BAR_CHARTS_DATA,
	REACT_QUERY_KEY.GET_ENDPOINT_STATUS_CODE_LATENCY_BAR_CHARTS_DATA,
];

export const getAllEndpointsWidgetData = (
	groupBy: BaseAutocompleteData[],
	domainName: string,
	filterExpression: string,
	// eslint-disable-next-line sonarjs/cognitive-complexity
): Widgets => {
	const isGroupedByAttribute = groupBy.length > 0;

	const widget = getWidgetQueryBuilder(
		getWidgetQuery({
			title: 'Endpoint Overview',
			description: 'Endpoint Overview',
			panelTypes: PANEL_TYPES.TABLE,
			queryData: [
				{
					aggregations: [
						{
							expression: 'count()',
						},
					],
					aggregateOperator: 'count',
					dataSource: DataSource.TRACES,
					disabled: false,
					expression: 'A',
					filter: {
						expression: combineInitialAndUserExpression(
							`${getDomainNameFilterExpression(
								domainName,
							)} AND ${clientKindExpression} AND http_url EXISTS`,
							filterExpression,
						),
					},
					functions: [],
					groupBy: isGroupedByAttribute
						? [...defaultGroupBy, ...groupBy]
						: defaultGroupBy,
					having: [],
					legend: 'Num of Calls',
					limit: 1000,
					orderBy: [],
					queryName: 'A',
					reduceTo: ReduceOperators.AVG,
					spaceAggregation: 'sum',
					stepInterval: 60,
					timeAggregation: 'count',
				},
				{
					aggregations: [
						{
							expression: 'p99(duration_nano)',
						},
					],
					aggregateOperator: 'p99',
					dataSource: DataSource.TRACES,
					disabled: false,
					expression: 'B',
					filter: {
						expression: combineInitialAndUserExpression(
							`${getDomainNameFilterExpression(
								domainName,
							)} AND ${clientKindExpression} AND http_url EXISTS`,
							filterExpression,
						),
					},
					functions: [],
					groupBy: isGroupedByAttribute
						? [...defaultGroupBy, ...groupBy]
						: defaultGroupBy,
					having: [],
					legend: 'Latency (ms)',
					limit: 1000,
					orderBy: [],
					queryName: 'B',
					reduceTo: ReduceOperators.AVG,
					spaceAggregation: 'sum',
					stepInterval: 60,
					timeAggregation: 'p99',
				},
				{
					aggregations: [
						{
							expression: 'max(timestamp)',
						},
					],
					aggregateOperator: 'max',
					dataSource: DataSource.TRACES,
					disabled: false,
					expression: 'C',
					filter: {
						expression: combineInitialAndUserExpression(
							`${getDomainNameFilterExpression(
								domainName,
							)} AND ${clientKindExpression} AND http_url EXISTS`,
							filterExpression,
						),
					},
					functions: [],
					groupBy: isGroupedByAttribute
						? [...defaultGroupBy, ...groupBy]
						: defaultGroupBy,
					having: [],
					legend: 'Last Used',
					limit: 1000,
					orderBy: [],
					queryName: 'C',
					reduceTo: ReduceOperators.AVG,
					spaceAggregation: 'sum',
					stepInterval: 60,
					timeAggregation: 'max',
				},
				{
					aggregations: [
						{
							expression: 'count()',
						},
					],
					aggregateOperator: 'count',
					dataSource: DataSource.TRACES,
					disabled: true,
					expression: 'D',
					filter: {
						expression: combineInitialAndUserExpression(
							`${getDomainNameFilterExpression(
								domainName,
							)} AND ${clientKindExpression} AND has_error = true AND http_url EXISTS`,
							filterExpression,
						),
					},
					functions: [],
					groupBy: isGroupedByAttribute
						? [...defaultGroupBy, ...groupBy]
						: defaultGroupBy,
					having: [],
					legend: '',
					limit: 1000,
					orderBy: [],
					queryName: 'D',
					reduceTo: ReduceOperators.AVG,
					spaceAggregation: 'sum',
					stepInterval: 60,
					timeAggregation: 'count',
				},
			],
			queryFormulas: [
				{
					queryName: 'F1',
					expression: '(D/A)*100',
					disabled: false,
					legend: 'error percentage',
				},
			],
			yAxisUnit: 'ops/s',
		}),
	);

	widget.renderColumnCell = {
		[SPAN_ATTRIBUTES.HTTP_URL]: (url: string | number): ReactNode => {
			if (isEmptyFilterValue(url) || !url || url === 'n/a') {
				return <span>-</span>;
			}

			const { endpoint } = extractPortAndEndpoint(String(url));
			return <span>{getDisplayValue(endpoint)}</span>;
		},
		A: (numOfCalls: any): ReactNode => (
			<span>
				{numOfCalls === 'n/a' || numOfCalls === undefined ? '-' : numOfCalls}
			</span>
		),
		B: (latency: any): ReactNode => (
			<span>
				{latency === 'n/a' || latency === undefined
					? '-'
					: `${Math.round(Number(latency) / 1000000)} ms`}
			</span>
		),
		C: (lastUsed: any): ReactNode => (
			<span>
				{lastUsed === 'n/a' || lastUsed === undefined
					? '-'
					: getLastUsedRelativeTime(
							new Date(new Date(lastUsed).toISOString()).getTime(),
						)}
			</span>
		),
		F1: (errorRate: any): ReactNode => (
			<div className="progress-bar error-rate">
				<Progress
					percent={Number(
						(
							(errorRate === 'n/a' || errorRate === '-' ? 0 : errorRate) as number
						).toFixed(2),
					)}
					showInfo
					color={metricProgressColor(
						Number(
							(
								(errorRate === 'n/a' || errorRate === '-' ? 0 : errorRate) as number
							).toFixed(2),
						),
					)}
				/>
			</div>
		),
	};

	widget.customColTitles = {
		[SPAN_ATTRIBUTES.HTTP_URL]: 'Endpoint',
		[SPAN_ATTRIBUTES.SERVER_PORT]: 'Port',
	};

	widget.title = (
		<div
			style={{
				display: 'flex',
				alignItems: 'center',
				gap: '10px',
				padding: '12px',
				color: 'var(--Vanilla-100, #fff)',
				fontFamily: 'Inter',
				fontSize: '14px',
				fontStyle: 'normal',
				fontWeight: 400,
				lineHeight: '18px',
			}}
		>
			Endpoint Overview
			<Tooltip title="Click on any row to get corresponding endpoint stats">
				<Info size={16} color="white" />
			</Tooltip>
		</div>
	);

	return widget;
};

const keysToRemove = [SPAN_ATTRIBUTES.HTTP_URL, 'key', 'A', 'B', 'C', 'F1'];

// A group without a value for a key is the set of spans missing that attribute.
export const getGroupByExpressionFromRowData = (
	rowData: Record<string, string | number | boolean | null | undefined>,
): string =>
	Object.keys(rowData)
		.filter((key) => !keysToRemove.includes(key))
		.map((key) => {
			const value = rowData[key];
			return value === null || value === undefined
				? `${key} NOT EXISTS`
				: `${key} = ${formatValueForExpression(value)}`;
		})
		.join(' AND ');

export const getRateOverTimeWidgetData = (
	domainName: string,
	endPointName: string,
	filterExpression: string,
): Widgets => {
	let legend = domainName;
	if (endPointName) {
		const { endpoint } = extractPortAndEndpoint(endPointName);
		legend = `${endpoint}`;
	}

	return getWidgetQueryBuilder(
		getWidgetQuery({
			title: 'Rate Over Time',
			description: 'Rate over time.',
			queryData: [
				{
					aggregations: [
						{
							expression: 'rate()',
						},
					],
					aggregateOperator: 'rate',
					dataSource: DataSource.TRACES,
					disabled: false,
					expression: 'A',
					filter: {
						expression: combineInitialAndUserExpression(
							`http_host = '${domainName}'`,
							filterExpression,
						),
					},
					functions: [],
					groupBy: [],
					having: [],
					legend,
					limit: null,
					orderBy: [],
					queryName: 'A',
					reduceTo: ReduceOperators.AVG,
					spaceAggregation: 'sum',
					stepInterval: null,
					timeAggregation: 'rate',
				},
			],
			yAxisUnit: 'ops/s',
		}),
	);
};

export const getLatencyOverTimeWidgetData = (
	domainName: string,
	endPointName: string,
	filterExpression: string,
): Widgets => {
	let legend = domainName;
	if (endPointName) {
		const { endpoint } = extractPortAndEndpoint(endPointName);
		legend = `${endpoint}`;
	}

	return getWidgetQueryBuilder(
		getWidgetQuery({
			title: 'Latency Over Time',
			description: 'Latency over time.',
			queryData: [
				{
					aggregations: [
						{
							expression: 'p99(duration_nano)',
						},
					],
					aggregateOperator: 'p99',
					dataSource: DataSource.TRACES,
					disabled: false,
					expression: 'A',
					filter: {
						expression: combineInitialAndUserExpression(
							`http_host = '${domainName}'`,
							filterExpression,
						),
					},
					functions: [],
					groupBy: [],
					having: [],
					legend,
					limit: null,
					orderBy: [],
					queryName: 'A',
					reduceTo: ReduceOperators.AVG,
					spaceAggregation: 'sum',
					stepInterval: null,
					timeAggregation: 'p99',
				},
			],
			yAxisUnit: 'ns',
		}),
	);
};

/**
 * Helper function to get the start and end status codes from a status code range string
 * @param value Status code range string (e.g. '200-299') or boolean
 * @returns Tuple of [startStatusCode, endStatusCode] as strings
 */
const getStartAndEndStatusCode = (
	value: string | boolean,
): [string, string] => {
	if (!value) {
		return ['', ''];
	}

	switch (value) {
		case '100-199':
			return ['100', '199'];
		case '200-299':
			return ['200', '299'];
		case '300-399':
			return ['300', '399'];
		case '400-499':
			return ['400', '499'];
		case '500-599':
			return ['500', '599'];
		default:
			return ['', ''];
	}
};

export const getCustomFiltersForBarChart = (
	metric:
		| {
				[key: string]: string;
		  }
		| undefined,
): TagFilterItem[] => {
	if (!metric?.response_status_code) {
		return [];
	}
	const [startStatusCode, endStatusCode] = getStartAndEndStatusCode(
		metric.response_status_code,
	);
	return [
		{
			id: v4(),
			key: {
				dataType: DataTypes.String,
				id: 'response_status_code--string--tag--false',
				key: 'response_status_code',
				type: 'tag',
			},
			op: '>=',
			value: startStatusCode,
		},
		{
			id: v4(),
			key: {
				dataType: DataTypes.String,
				id: 'response_status_code--string--tag--false',
				key: 'response_status_code',
				type: 'tag',
			},
			op: '<=',
			value: endStatusCode,
		},
	];
};
