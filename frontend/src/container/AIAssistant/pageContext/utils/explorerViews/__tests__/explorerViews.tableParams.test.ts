import { SavedviewtypesSourceDTO } from 'api/generated/services/sigNoz.schemas';
import type { TelemetryFieldKey } from 'api/v5/v5';
import {
	initialQueriesMap,
	initialQueryAIWithType,
	PANEL_TYPES,
} from 'constants/queryBuilder';
import { DEFAULT_PER_PAGE_VALUE } from 'container/Controls/config';
import type { Query } from 'types/api/queryBuilder/queryBuilderData';

import { toExplorerDataView } from '../toExplorerDataView';
import { viewOf } from './explorerViewsTestUtils';

const SERVICE_NAME: TelemetryFieldKey = {
	name: 'service.name',
	fieldContext: 'resource',
	signal: 'traces',
};

function withColumns(query: Query): Query {
	return {
		...query,
		builder: {
			...query.builder,
			queryData: query.builder.queryData.map((data) => ({
				...data,
				selectColumns: [SERVICE_NAME],
			})),
		},
	};
}

describe('explorerViews table params', () => {
	it('sends the AI list page the user is on, with their columns', () => {
		const view = toExplorerDataView({
			view: viewOf(SavedviewtypesSourceDTO.ai_observability),
			panelType: PANEL_TYPES.LIST,
			stagedQuery: initialQueryAIWithType,
			list: { pagination: { offset: 20, limit: 10 }, columns: [SERVICE_NAME] },
		});

		expect(view.query).toMatchObject({
			compositeQuery: {
				queries: [
					{
						spec: {
							offset: 20,
							limit: 10,
							selectFields: [{ name: 'service.name', fieldContext: 'resource' }],
						},
					},
				],
			},
		});
	});

	it('sends the AI trace view page the user is on', () => {
		const view = toExplorerDataView({
			view: viewOf(SavedviewtypesSourceDTO.ai_observability),
			panelType: PANEL_TYPES.TRACE,
			stagedQuery: initialQueryAIWithType,
			list: { pagination: { offset: 50, limit: 25 } },
		});

		expect(view.query).toMatchObject({
			compositeQuery: { queries: [{ spec: { offset: 50, limit: 25 } }] },
		});
	});

	it('sends the traces Traces tab page the user is on', () => {
		const view = toExplorerDataView({
			view: viewOf(SavedviewtypesSourceDTO.traces),
			panelType: PANEL_TYPES.TRACE,
			stagedQuery: initialQueriesMap.traces,
			list: { tracesTablePage: { offset: 40, limit: 20 } },
		});

		expect(view.query).toMatchObject({
			compositeQuery: { queries: [{ spec: { offset: 40, limit: 20 } }] },
		});
	});

	it('sends the traces List first page asking for every span field', () => {
		const view = toExplorerDataView({
			view: viewOf(SavedviewtypesSourceDTO.traces),
			panelType: PANEL_TYPES.LIST,
			stagedQuery: withColumns(initialQueriesMap.traces),
		});

		expect(view.query).toMatchObject({
			compositeQuery: {
				queries: [
					{
						spec: {
							offset: 0,
							limit: DEFAULT_PER_PAGE_VALUE,
							selectFields: undefined,
						},
					},
				],
			},
		});
	});
});
