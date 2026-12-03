import {
	DataShapeDTO,
	type DataViewDTO,
	KnownAssistantSurfaceDTO,
} from '@signozhq/noz-client';
import { SavedviewtypesSourceDTO } from 'api/generated/services/sigNoz.schemas';
import { initialQueriesMap, PANEL_TYPES } from 'constants/queryBuilder';
import { makeView } from 'container/SavedViews/__tests__/savedViewsTestUtils';
import { useActiveSavedView } from 'container/SavedViews/hooks/useActiveSavedView';
import { AllTheProviders, renderHook } from 'tests/test-utils';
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

function renderExplorer(panelType: PANEL_TYPES): void {
	renderHook(() => useExplorerAssistantContext(SavedviewtypesSourceDTO.logs), {
		wrapper: ({ children }): JSX.Element => (
			<AllTheProviders
				queryBuilderOverrides={{ stagedQuery: initialQueriesMap.logs, panelType }}
			>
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
});
