import {
	DataShapeDTO,
	KnownDataSignalDTO,
	KnownDataViewKeyDTO,
} from '@signozhq/noz-client';
import { SavedviewtypesSourceDTO } from 'api/generated/services/sigNoz.schemas';
import { initialQueriesMap, PANEL_TYPES } from 'constants/queryBuilder';
import type { Query } from 'types/api/queryBuilder/queryBuilderData';

import { toExplorerDataView } from '../toExplorerDataView';
import {
	EXPRESSION,
	sortedBy,
	viewOf,
	withFilter,
} from './explorerViewsTestUtils';

describe('explorerViews on the logs explorer', () => {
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

	it('keeps a copied log link to that log and older ones, as the list fetches', () => {
		const view = toExplorerDataView({
			view: viewOf(SavedviewtypesSourceDTO.logs),
			panelType: PANEL_TYPES.LIST,
			stagedQuery: withFilter(initialQueriesMap.logs),
			list: { activeLogId: 'log-1' },
		});

		expect(view.query?.compositeQuery).toMatchObject({
			queries: [
				{ spec: { filter: { expression: `${EXPRESSION} id <= 'log-1'` } } },
			],
		});
	});
});
