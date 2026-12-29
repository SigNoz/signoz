import {
	NO_DELAY_USER_EVENT,
	screen,
	userEvent,
	waitFor,
} from 'tests/test-utils';
import {
	DataShapeDTO,
	type DataViewDTO,
	KnownAssistantSurfaceDTO,
} from '@signozhq/noz-client';
import { SavedviewtypesSourceDTO } from 'api/generated/services/sigNoz.schemas';
import {
	initialQueriesMap,
	initialQueryAIWithType,
	initialQueryMeterWithType,
	PANEL_TYPES,
} from 'constants/queryBuilder';
import { QueryParams } from 'constants/query';
import ROUTES from 'constants/routes';
import { mockSavedViewsApi } from 'container/SavedViews/__tests__/savedViewsApiMock';
import {
	explorerUrl,
	makeView,
	renderWithExplorerProviders,
	viewUrl,
} from 'container/SavedViews/__tests__/savedViewsTestUtils';
import { useTracesTablePagination } from 'container/TracesExplorer/TracesTable/useTracesTablePagination';
import type { Query } from 'types/api/queryBuilder/queryBuilderData';
import { DataSource } from 'types/common/queryBuilder';

import { snapshotAssistantContext } from '../../store/usePageContextStore';
import { useExplorerAssistantContext } from '../useExplorerAssistantContext';

const LOGS_VIEW = makeView({
	id: 'v1',
	displayName: 'Checkout errors',
	source: SavedviewtypesSourceDTO.logs,
	dataSource: DataSource.LOGS,
});

function Explorer({
	source,
	sendQuery,
}: {
	source: SavedviewtypesSourceDTO;
	sendQuery?: boolean;
}): null {
	useExplorerAssistantContext(source, { sendQuery });
	return null;
}

function TracesPager(): JSX.Element {
	const { setPage } = useTracesTablePagination();
	return (
		<button type="button" data-testid="go-to-page-3" onClick={() => setPage(3)}>
			3
		</button>
	);
}

function explorerView(): DataViewDTO | undefined {
	return snapshotAssistantContext({
		surface: KnownAssistantSurfaceDTO.logexplorer,
		activeViewPath: [],
	})?.state?.dataViews?.[0];
}

function renderExplorer({
	path = ROUTES.LOGS_EXPLORER,
	source = SavedviewtypesSourceDTO.logs,
	dataSource = DataSource.LOGS,
	query = initialQueriesMap.logs,
	panelType,
}: {
	path?: string;
	source?: SavedviewtypesSourceDTO;
	dataSource?: DataSource;
	query?: Query;
	panelType: PANEL_TYPES;
}): void {
	renderWithExplorerProviders(
		<Explorer source={source} />,
		explorerUrl(path, { query, panelType }),
		dataSource,
	);
}

describe('useExplorerAssistantContext', () => {
	beforeEach(() => {
		mockSavedViewsApi([LOGS_VIEW]);
	});

	it('adds the view with the query that ran, the columns shown and the applied saved view', async () => {
		renderWithExplorerProviders(
			<Explorer source={SavedviewtypesSourceDTO.logs} />,
			viewUrl(ROUTES.LOGS_EXPLORER, LOGS_VIEW),
			DataSource.LOGS,
		);

		await waitFor(() =>
			expect(explorerView()).toMatchObject({
				key: 'log_explorer',
				shape: DataShapeDTO.list,
				signal: 'logs',
				focused: true,
				query: { requestType: 'raw' },
				savedView: { id: 'v1', name: 'Checkout errors', dirty: false },
			}),
		);
		expect(explorerView()?.visibleFields).toStrictEqual([
			{ name: 'timestamp', fieldContext: 'log' },
			{ name: 'body', fieldContext: 'log' },
		]);
	});

	it('sends no query while the metrics explorer draws one chart per query', () => {
		renderWithExplorerProviders(
			<Explorer source={SavedviewtypesSourceDTO.metrics} sendQuery={false} />,
			explorerUrl(ROUTES.METRICS_EXPLORER_EXPLORER, {
				query: initialQueriesMap.metrics,
				panelType: PANEL_TYPES.TIME_SERIES,
			}),
			DataSource.METRICS,
		);

		expect(explorerView()).toMatchObject({
			key: 'metric_chart',
			shape: DataShapeDTO.timeseries,
			signal: 'metrics',
		});
		expect(explorerView()?.query).toBeUndefined();
	});

	it('sends the metrics explorer chart as a time series, though its url names no panel type', () => {
		renderWithExplorerProviders(
			<Explorer source={SavedviewtypesSourceDTO.metrics} />,
			explorerUrl(ROUTES.METRICS_EXPLORER_EXPLORER, {
				query: initialQueriesMap.metrics,
			}),
			DataSource.METRICS,
		);

		expect(explorerView()).toMatchObject({
			shape: DataShapeDTO.timeseries,
			query: { requestType: 'time_series' },
		});
	});

	it('sends no columns outside the list view', () => {
		renderExplorer({ panelType: PANEL_TYPES.TIME_SERIES });

		expect(explorerView()).toMatchObject({ shape: DataShapeDTO.timeseries });
		expect(explorerView()?.visibleFields).toBeUndefined();
	});

	it('sends the meter explorer chart as a time series, though its url names no panel type', () => {
		renderWithExplorerProviders(
			<Explorer source={SavedviewtypesSourceDTO.meter} />,
			explorerUrl(ROUTES.METER_EXPLORER, { query: initialQueryMeterWithType }),
			DataSource.METRICS,
		);

		expect(explorerView()).toMatchObject({
			key: 'metric_chart',
			shape: DataShapeDTO.timeseries,
			signal: 'metrics',
			query: { requestType: 'time_series' },
		});
	});

	it('sends the traces list with its pinned timestamp column first', () => {
		renderExplorer({
			path: ROUTES.TRACES_EXPLORER,
			source: SavedviewtypesSourceDTO.traces,
			dataSource: DataSource.TRACES,
			query: initialQueriesMap.traces,
			panelType: PANEL_TYPES.LIST,
		});

		expect(explorerView()?.visibleFields?.[0]).toStrictEqual({
			name: 'timestamp',
			fieldContext: 'span',
		});
	});

	it('sends the traces Traces tab page from the URL', () => {
		renderWithExplorerProviders(
			<Explorer source={SavedviewtypesSourceDTO.traces} />,
			`${explorerUrl(ROUTES.TRACES_EXPLORER, {
				query: initialQueriesMap.traces,
				panelType: PANEL_TYPES.TRACE,
			})}&page=3&limit=50`,
			DataSource.TRACES,
		);

		expect(explorerView()?.query).toMatchObject({
			compositeQuery: { queries: [{ spec: { offset: 100, limit: 50 } }] },
		});
	});

	it('sends the traces Traces tab page the user moved to', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderWithExplorerProviders(
			<>
				<Explorer source={SavedviewtypesSourceDTO.traces} />
				<TracesPager />
			</>,
			`${explorerUrl(ROUTES.TRACES_EXPLORER, {
				query: initialQueriesMap.traces,
				panelType: PANEL_TYPES.TRACE,
			})}&page=1&limit=50`,
			DataSource.TRACES,
		);

		await user.click(screen.getByTestId('go-to-page-3'));

		await waitFor(() =>
			expect(explorerView()?.query).toMatchObject({
				compositeQuery: { queries: [{ spec: { offset: 100, limit: 50 } }] },
			}),
		);
	});

	it('sends the AI list page from the URL', () => {
		renderWithExplorerProviders(
			<Explorer source={SavedviewtypesSourceDTO.ai_observability} />,
			`${explorerUrl(ROUTES.AI_OBSERVABILITY_EXPLORER, {
				query: initialQueryAIWithType,
				panelType: PANEL_TYPES.LIST,
			})}&${QueryParams.pagination}=${encodeURIComponent(
				JSON.stringify({ offset: 30, limit: 10 }),
			)}`,
			DataSource.TRACES,
		);

		expect(explorerView()?.query).toMatchObject({
			compositeQuery: { queries: [{ spec: { offset: 30, limit: 10 } }] },
		});
	});

	it("sends the AI explorer's Trace view columns", () => {
		renderExplorer({
			path: ROUTES.AI_OBSERVABILITY_EXPLORER,
			source: SavedviewtypesSourceDTO.ai_observability,
			dataSource: DataSource.TRACES,
			query: initialQueryAIWithType,
			panelType: PANEL_TYPES.TRACE,
		});

		expect(explorerView()?.visibleFields?.slice(0, 3)).toStrictEqual([
			{ name: 'trace_id' },
			{ name: 'service.name', fieldContext: 'resource' },
			{ name: 'root_span_name' },
		]);
	});
});
