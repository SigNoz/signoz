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
import { DataTypes } from 'types/api/queryBuilder/queryAutocompleteResponse';
import type { Query } from 'types/api/queryBuilder/queryBuilderData';

import { EXPLORER_VIEWS, toExplorerDataView } from '../explorerViews';

const EXPRESSION = "service.name = 'checkout' AND severity_text = 'ERROR'";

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
			view: EXPLORER_VIEWS[SavedviewtypesSourceDTO.traces] ?? { key: '' },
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
			view: EXPLORER_VIEWS[SavedviewtypesSourceDTO.traces] ?? { key: '' },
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

	it('marks the AI explorer by its query type, on the traces view', () => {
		const view = toExplorerDataView({
			view: EXPLORER_VIEWS[SavedviewtypesSourceDTO.ai_observability] ?? {
				key: '',
			},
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
			view: EXPLORER_VIEWS[SavedviewtypesSourceDTO.metrics] ?? { key: '' },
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
