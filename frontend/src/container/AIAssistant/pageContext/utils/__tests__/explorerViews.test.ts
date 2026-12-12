import {
	DataShapeDTO,
	KnownDataSignalDTO,
	KnownDataViewKeyDTO,
} from '@signozhq/noz-client';
import { SavedviewtypesSourceDTO } from 'api/generated/services/sigNoz.schemas';
import {
	initialQueriesMap,
	initialQueryAIWithType,
	PANEL_TYPES,
} from 'constants/queryBuilder';
import {
	getActiveBuilder,
	getBuilderSlotKeyForQueryType,
	replaceBuilderBySlotKey,
} from 'lib/query/builderSlot';
import { DataTypes } from 'types/api/queryBuilder/queryAutocompleteResponse';
import type { Query } from 'types/api/queryBuilder/queryBuilderData';

import {
	EXPLORER_VIEWS,
	type ExplorerView,
	toExplorerDataView,
} from '../explorerViews';

function viewOf(source: SavedviewtypesSourceDTO): ExplorerView {
	const view = EXPLORER_VIEWS[source];
	if (!view) {
		throw new Error(`No explorer view for ${source}`);
	}
	return view;
}

const EXPRESSION = "service.name = 'checkout' AND severity_text = 'ERROR'";

function sortedBy(query: Query, columnName: string, order: string): Query {
	const builder = getActiveBuilder(query);
	return replaceBuilderBySlotKey(
		query,
		getBuilderSlotKeyForQueryType(query.queryType),
		{
			...builder,
			queryData: builder.queryData.map((data) => ({
				...data,
				orderBy: [{ columnName, order }],
			})),
		},
	);
}

function withFilter(query: Query): Query {
	return {
		...query,
		builder: {
			...query.builder,
			queryData: query.builder.queryData.map((data) => ({
				...data,
				filter: { expression: EXPRESSION },
			})),
		},
	};
}

describe('explorerViews', () => {
	it('sends the logs explorer as the guide shows it: the query that ran, columns and saved view', () => {
		const view = toExplorerDataView({
			view: {
				key: KnownDataViewKeyDTO.log_explorer,
				signal: KnownDataSignalDTO.logs,
			},
			panelType: PANEL_TYPES.LIST,
			stagedQuery: withFilter(initialQueriesMap.logs),
			visibleFields: [{ name: 'service.name', fieldContext: 'resource' }],
			savedView: { id: 'v1', name: 'Checkout errors', dirty: false },
		});

		expect(view).toMatchObject({
			key: 'log_explorer',
			shape: DataShapeDTO.list,
			signal: 'logs',
			focused: true,
			query: {
				requestType: 'raw',
				compositeQuery: {
					queries: [
						{
							type: 'builder_query',
							spec: { name: 'A', signal: 'logs', filter: { expression: EXPRESSION } },
						},
					],
				},
			},
			visibleFields: [{ name: 'service.name', fieldContext: 'resource' }],
			savedView: { id: 'v1', name: 'Checkout errors', dirty: false },
		});
	});

	it('sends the traces explorer with its builder query on the traces view', () => {
		const view = toExplorerDataView({
			view: viewOf(SavedviewtypesSourceDTO.traces),
			panelType: PANEL_TYPES.LIST,
			stagedQuery: withFilter(initialQueriesMap.traces),
		});

		expect(view).toMatchObject({
			key: 'trace_explorer',
			shape: DataShapeDTO.list,
			signal: 'traces',
			focused: true,
			query: {
				requestType: 'raw',
				compositeQuery: {
					queries: [
						{
							type: 'builder_query',
							spec: {
								name: 'A',
								signal: 'traces',
								filter: { expression: EXPRESSION },
							},
						},
					],
				},
			},
		});
	});

	it('sends a list without the grouping a chart left in the query', () => {
		const grouped: Query = {
			...initialQueriesMap.traces,
			builder: {
				...initialQueriesMap.traces.builder,
				queryData: initialQueriesMap.traces.builder.queryData.map((data) => ({
					...data,
					groupBy: [
						{ key: 'service.name', dataType: DataTypes.String, type: 'resource' },
					],
					having: { expression: 'count() > 5' },
				})),
			},
		};

		const view = toExplorerDataView({
			view: viewOf(SavedviewtypesSourceDTO.traces),
			panelType: PANEL_TYPES.LIST,
			stagedQuery: grouped,
		});

		expect(view.query?.compositeQuery).toMatchObject({
			queries: [
				{
					type: 'builder_query',
					spec: { name: 'A', groupBy: undefined, having: undefined },
				},
			],
		});
	});

	it.each([
		[SavedviewtypesSourceDTO.traces, initialQueriesMap.traces, PANEL_TYPES.LIST],
		[
			SavedviewtypesSourceDTO.ai_observability,
			initialQueryAIWithType,
			PANEL_TYPES.LIST,
		],
		[
			SavedviewtypesSourceDTO.ai_observability,
			initialQueryAIWithType,
			PANEL_TYPES.TRACE,
		],
	])(
		'keeps the sort the user picked on the %s %s view',
		(source, query, panelType) => {
			const view = toExplorerDataView({
				view: viewOf(source),
				panelType,
				stagedQuery: sortedBy(query, 'duration_nano', 'asc'),
			});

			expect(view.query?.compositeQuery).toMatchObject({
				queries: [
					{
						spec: { order: [{ key: { name: 'duration_nano' }, direction: 'asc' }] },
					},
				],
			});
		},
	);

	it('sends the traces Traces tab without a sort, as it fetches', () => {
		const view = toExplorerDataView({
			view: viewOf(SavedviewtypesSourceDTO.traces),
			panelType: PANEL_TYPES.TRACE,
			stagedQuery: sortedBy(initialQueriesMap.traces, 'duration_nano', 'asc'),
		});

		expect(view.query?.compositeQuery.queries).toMatchObject([
			{ spec: { order: undefined } },
		]);
	});

	it("falls back to the AI trace view's own sort", () => {
		const view = toExplorerDataView({
			view: viewOf(SavedviewtypesSourceDTO.ai_observability),
			panelType: PANEL_TYPES.TRACE,
			stagedQuery: initialQueryAIWithType,
		});

		expect(view.query?.compositeQuery).toMatchObject({
			queries: [
				{
					spec: {
						order: [{ key: { name: 'last_activity_time' }, direction: 'desc' }],
					},
				},
			],
		});
	});

	it('sends the logs list enabled, ordered by its sort then id', () => {
		const disabled: Query = {
			...initialQueriesMap.logs,
			builder: {
				...initialQueriesMap.logs.builder,
				queryData: initialQueriesMap.logs.builder.queryData.map((data) => ({
					...data,
					disabled: true,
				})),
			},
		};

		const view = toExplorerDataView({
			view: viewOf(SavedviewtypesSourceDTO.logs),
			panelType: PANEL_TYPES.LIST,
			stagedQuery: sortedBy(disabled, 'timestamp', 'asc'),
		});

		expect(view.query?.compositeQuery).toMatchObject({
			queries: [
				{
					spec: {
						disabled: false,
						order: [
							{ key: { name: 'timestamp' }, direction: 'asc' },
							{ key: { name: 'id' }, direction: 'asc' },
						],
					},
				},
			],
		});
	});

	it('marks the AI explorer by its query type, on the traces view', () => {
		const view = toExplorerDataView({
			view: viewOf(SavedviewtypesSourceDTO.ai_observability),
			panelType: PANEL_TYPES.TRACE,
			stagedQuery: initialQueryAIWithType,
		});

		expect(view).toMatchObject({
			key: 'trace_explorer',
			shape: DataShapeDTO.list,
			signal: 'traces',
			query: {
				requestType: 'trace',
				compositeQuery: { queries: [{ type: 'builder_ai_query' }] },
			},
		});
	});

	it('sends the metrics explorer chart as a time series', () => {
		const view = toExplorerDataView({
			view: viewOf(SavedviewtypesSourceDTO.metrics),
			panelType: PANEL_TYPES.TIME_SERIES,
			stagedQuery: initialQueriesMap.metrics,
		});

		expect(view).toMatchObject({
			key: 'metric_chart',
			shape: DataShapeDTO.timeseries,
			signal: 'metrics',
			query: { requestType: 'time_series' },
		});
	});

	it('sends no query before one has run', () => {
		expect(
			toExplorerDataView({
				view: {
					key: KnownDataViewKeyDTO.log_explorer,
					signal: KnownDataSignalDTO.logs,
				},
				panelType: PANEL_TYPES.LIST,
				stagedQuery: null,
			}).query,
		).toBeUndefined();
	});
});
