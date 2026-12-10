import {
	DataShapeDTO,
	type DataViewDTO,
	KnownAssistantSurfaceDTO,
} from '@signozhq/noz-client';
import { SavedviewtypesSourceDTO } from 'api/generated/services/sigNoz.schemas';
import {
	initialQueriesMap,
	initialQueryAIWithType,
	PANEL_TYPES,
} from 'constants/queryBuilder';
import { makeView } from 'container/SavedViews/__tests__/savedViewsTestUtils';
import { useActiveSavedView } from 'container/SavedViews/hooks/useActiveSavedView';
import { AllTheProviders, renderHook } from 'tests/test-utils';
import type { Query } from 'types/api/queryBuilder/queryBuilderData';
import { DataSource } from 'types/common/queryBuilder';

import { snapshotAssistantContext } from '../../store/usePageContextStore';
import { useExplorerAssistantContext } from '../useExplorerAssistantContext';

jest.mock('container/SavedViews/hooks/useActiveSavedView', () => ({
	useActiveSavedView: jest.fn(),
}));
const mockUseActiveSavedView = jest.mocked(useActiveSavedView);

function explorerView(): DataViewDTO | undefined {
	return snapshotAssistantContext({
		surface: KnownAssistantSurfaceDTO.logexplorer,
		activeViewPath: [],
	})?.state?.dataViews?.[0];
}

function renderExplorer(
	panelType: PANEL_TYPES,
	source: SavedviewtypesSourceDTO = SavedviewtypesSourceDTO.logs,
	stagedQuery: Query = initialQueriesMap.logs,
): void {
	renderHook(() => useExplorerAssistantContext(source), {
		wrapper: ({ children }): JSX.Element => (
			<AllTheProviders queryBuilderOverrides={{ stagedQuery, panelType }}>
				{children}
			</AllTheProviders>
		),
	});
}

describe('useExplorerAssistantContext', () => {
	beforeEach(() => {
		mockUseActiveSavedView.mockReturnValue({
			view: makeView({
				id: 'v1',
				displayName: 'Checkout errors',
				source: SavedviewtypesSourceDTO.logs,
				dataSource: DataSource.LOGS,
			}),
			isLoading: false,
			isError: false,
			isReadDenied: false,
			errorMessage: undefined,
			hasUnsavedChanges: true,
		});
	});

	it('adds the view with the query that ran, the columns shown and the applied saved view', () => {
		renderExplorer(PANEL_TYPES.LIST);

		expect(explorerView()).toMatchObject({
			key: 'log_explorer',
			shape: DataShapeDTO.list,
			signal: 'logs',
			focused: true,
			query: { requestType: 'raw' },
			savedView: { id: 'v1', name: 'Checkout errors', dirty: true },
		});
		expect(explorerView()?.visibleFields).toStrictEqual([
			{ name: 'timestamp', fieldContext: 'log' },
			{ name: 'body', fieldContext: 'log' },
		]);
	});

	it('sends no columns outside the list view', () => {
		renderExplorer(PANEL_TYPES.TIME_SERIES);

		expect(explorerView()).toMatchObject({ shape: DataShapeDTO.timeseries });
		expect(explorerView()?.visibleFields).toBeUndefined();
	});

	it('sends the traces list with its pinned timestamp column first', () => {
		renderExplorer(
			PANEL_TYPES.LIST,
			SavedviewtypesSourceDTO.traces,
			initialQueriesMap.traces,
		);

		expect(explorerView()?.visibleFields?.[0]).toStrictEqual({
			name: 'timestamp',
			fieldContext: 'span',
		});
	});

	it("sends the AI explorer's Trace view columns", () => {
		renderExplorer(
			PANEL_TYPES.TRACE,
			SavedviewtypesSourceDTO.ai_observability,
			initialQueryAIWithType,
		);

		expect(explorerView()?.visibleFields?.slice(0, 3)).toStrictEqual([
			{ name: 'trace_id' },
			{ name: 'service.name', fieldContext: 'resource' },
			{ name: 'root_span_name' },
		]);
	});
});
