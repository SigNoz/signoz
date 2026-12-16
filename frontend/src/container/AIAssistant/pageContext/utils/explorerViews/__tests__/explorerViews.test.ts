import {
	DataShapeDTO,
	KnownDataSignalDTO,
	KnownDataViewKeyDTO,
} from '@signozhq/noz-client';
import { SavedviewtypesSourceDTO } from 'api/generated/services/sigNoz.schemas';
import {
	initialQueriesMap,
	initialQueryAIWithType,
	initialQueryBuilderFormTraceOperatorValues,
	PANEL_TYPES,
} from 'constants/queryBuilder';
import { DataTypes } from 'types/api/queryBuilder/queryAutocompleteResponse';
import type { Query } from 'types/api/queryBuilder/queryBuilderData';

import { toExplorerDataView } from '../toExplorerDataView';
import {
	EXPRESSION,
	sortedBy,
	viewOf,
	withFilter,
} from './explorerViewsTestUtils';

describe('explorerViews', () => {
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

	it('sends trace operators by their builder slot, without blank ones', () => {
		const operator = {
			...initialQueryBuilderFormTraceOperatorValues,
			queryName: 'Renamed',
			expression: 'A => A',
		};
		const query: Query = {
			...initialQueriesMap.traces,
			builder: {
				...initialQueriesMap.traces.builder,
				queryTraceOperator: [
					operator,
					{ ...operator, queryName: 'Blank', expression: ' ' },
				],
			},
		};

		const view = toExplorerDataView({
			view: viewOf(SavedviewtypesSourceDTO.traces),
			panelType: PANEL_TYPES.TIME_SERIES,
			stagedQuery: query,
		});

		expect(view.query?.compositeQuery).toMatchObject({
			queries: [{ type: 'builder_query' }, { type: 'builder_trace_operator' }],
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
