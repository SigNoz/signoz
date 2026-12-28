// https://virtuoso.dev/mocking-in-tests/
import { VirtuosoMockContext } from 'react-virtuoso';
import {
	initialQueriesMap,
	initialQueryBuilderFormValues,
	PANEL_TYPES,
} from 'constants/queryBuilder';
import { ENVIRONMENT } from 'constants/env';
import { LOCALSTORAGE } from 'constants/localStorage';
import { noop } from 'lodash-es';
import { server } from 'mocks-server/server';
import { rest } from 'msw';
import { PreferenceContextProvider } from 'providers/preferences/context/PreferenceContextProvider';
import { QueryBuilderContext } from 'providers/QueryBuilder';
import { render, screen, userEvent, waitFor } from 'tests/test-utils';
import { Query } from 'types/api/queryBuilder/queryBuilderData';

import LogsExplorer from '../index';

// mocking the graph components in this test as this should be handled separately
jest.mock(
	'container/TimeSeriesView/TimeSeriesView',
	() =>
		// eslint-disable-next-line @typescript-eslint/explicit-function-return-type
		function TimeSeriesView() {
			return <div>Time Series Chart</div>;
		},
);

const frequencyChartContent = 'Frequency chart content';
jest.mock(
	'container/LogsExplorerChart',
	() =>
		// eslint-disable-next-line @typescript-eslint/explicit-function-return-type
		function LogsExplorerChart() {
			return <div>{frequencyChartContent}</div>;
		},
);

jest.mock(
	'components/OverlayScrollbar/OverlayScrollbar',
	() =>
		function MockOverlayScrollbar({
			children,
		}: {
			children: React.ReactNode;
		}): JSX.Element {
			return <div>{children}</div>;
		},
);

jest.mock(
	'components/QueryBuilderV2/QueryV2/QuerySearch/QuerySearch',
	() =>
		function MockQuerySearch(): JSX.Element {
			return <div data-testid="mock-query-search" />;
		},
);

jest.mock('constants/panelTypes', () => ({
	AVAILABLE_EXPORT_PANEL_TYPES: ['graph', 'table'],
}));

jest.mock('d3-interpolate', () => ({
	interpolate: jest.fn(),
}));

jest.mock('hooks/useSafeNavigate', () => ({
	useSafeNavigate: (): any => ({
		safeNavigate: jest.fn(),
	}),
}));

// Mock usePreferenceSync
jest.mock('providers/preferences/sync/usePreferenceSync', () => ({
	usePreferenceSync: (): any => ({
		preferences: {
			columns: [],
			formatting: {
				maxLines: 1,
				format: 'table',
				fontSize: 'small',
				version: 1,
			},
		},
		loading: false,
		error: null,
		updateColumns: jest.fn(),
		updateFormatting: jest.fn(),
	}),
}));

const FREQUENCY_CHART_TOGGLE_TEST_ID = 'logs-frequency-chart-toggle';

describe('Logs Explorer Tests', () => {
	beforeEach(() => {
		localStorage.removeItem(LOCALSTORAGE.SHOW_FREQUENCY_CHART);
	});

	it('Logs Explorer default view test without data', async () => {
		const user = userEvent.setup();
		const { queryByText, getByTestId, queryByTestId } = render(
			<PreferenceContextProvider>
				<LogsExplorer />
			</PreferenceContextProvider>,
			undefined,
			{
				initialRoute: '/logs-explorer/?panelType=list&selectedExplorerView=list',
			},
		);

		// by default is hidden, toggle the chart and check it's visibility
		expect(queryByText(frequencyChartContent)).not.toBeInTheDocument();
		await user.click(getByTestId(FREQUENCY_CHART_TOGGLE_TEST_ID));
		expect(queryByText(frequencyChartContent)).toBeInTheDocument();

		// check the presence of search bar and query builder and absence of clickhouse
		const searchView = getByTestId('search-view');
		expect(searchView).toBeInTheDocument();
		const queryBuilderView = getByTestId('query-builder-view');
		expect(queryBuilderView).toBeInTheDocument();
		const clickhouseView = queryByTestId('clickhouse-view');
		expect(clickhouseView).not.toBeInTheDocument();

		// check the presence of List View / Time Series View / Table View using class names
		expect(screen.getByTestId('explorer-view-list')).toBeInTheDocument();
		expect(screen.getByTestId('explorer-view-timeseries')).toBeInTheDocument();
		expect(screen.getByTestId('explorer-view-table')).toBeInTheDocument();

		// // check the presence of old logs explorer CTA - TODO: add this once we have the header updated
		// const oldLogsCTA = getByText('Switch to Old Logs Explorer');
		// expect(oldLogsCTA).toBeInTheDocument();
	});

	it('renders the tab the url panelTypes param names', () => {
		render(
			<PreferenceContextProvider>
				<LogsExplorer />
			</PreferenceContextProvider>,
			undefined,
			{ initialRoute: '/logs-explorer/?panelTypes=%22graph%22' },
		);

		expect(screen.getByTestId('explorer-view-timeseries')).toHaveClass(
			'active-tab',
		);
		expect(screen.getByTestId('explorer-view-list')).not.toHaveClass(
			'active-tab',
		);
	});

	it('renders the patterns view without asking for the log list', async () => {
		const requestTypes: string[] = [];
		server.use(
			rest.post(
				`${ENVIRONMENT.baseURL}/api/v5/query_range`,
				async (req, res, ctx) => {
					const body = await req.json();
					requestTypes.push(body.requestType);
					return res(
						ctx.status(200),
						ctx.json({
							status: 'success',
							data: {
								type: 'pattern',
								data: {
									results: [
										{
											queryName: 'A',
											sampleRate: 1,
											total: 3,
											patterns: [
												{ id: '1', pattern: 'ok <*>', count: 3, percent: 100, trend: [] },
											],
										},
									],
								},
							},
						}),
					);
				},
			),
		);

		render(
			<PreferenceContextProvider>
				<LogsExplorer />
			</PreferenceContextProvider>,
			undefined,
			{
				initialRoute: `/logs-explorer/?panelTypes=%22list%22&logsExplorerView=%22patterns%22&compositeQuery=${encodeURIComponent(
					encodeURIComponent(JSON.stringify(initialQueriesMap.logs)),
				)}`,
			},
		);

		await expect(
			screen.findByTestId('pattern-template-1'),
		).resolves.toHaveTextContent('ok <*>');
		expect(screen.getByTestId('explorer-view-patterns')).toHaveClass(
			'active-tab',
		);
		expect(requestTypes).toStrictEqual(['pattern']);
	});

	// update this test properly
	it.skip('Logs Explorer Page should render with data', async () => {
		const { queryByText, queryByTestId } = render(
			<PreferenceContextProvider>
				<VirtuosoMockContext.Provider
					value={{ viewportHeight: 300, itemHeight: 100 }}
				>
					<LogsExplorer />
				</VirtuosoMockContext.Provider>
			</PreferenceContextProvider>,
			undefined,
			{
				initialRoute: '/logs-explorer/?panelType=list&selectedExplorerView=list',
			},
		);

		// check for loading state to be not present
		await waitFor(() =>
			expect(queryByText(`Retrieving your logs!`)).not.toBeInTheDocument(),
		);

		// check for no data state to not be present
		await waitFor(() =>
			expect(queryByText('No logs yet.')).not.toBeInTheDocument(),
		);

		// check for the data container loaded
		await waitFor(() =>
			expect(queryByTestId('logs-list-virtuoso')).toBeInTheDocument(),
		);
	});

	it('Multiple Current Queries', async () => {
		render(
			<QueryBuilderContext.Provider
				value={{
					isDefaultQuery: (): boolean => false,
					currentQuery: {
						...initialQueriesMap.metrics,
						builder: {
							...initialQueriesMap.metrics.builder,
							queryData: [
								initialQueryBuilderFormValues,
								initialQueryBuilderFormValues,
							],
							queryTraceOperator: [],
						},
					},
					setSupersetQuery: jest.fn(),
					supersetQuery: initialQueriesMap.metrics,
					stagedQuery: initialQueriesMap.metrics,
					initialDataSource: null,
					panelType: PANEL_TYPES.TIME_SERIES,
					isEnabledQuery: false,
					lastUsedQuery: 0,
					handleSetTraceOperatorData: noop,
					removeAllQueryBuilderEntities: noop,
					removeTraceOperator: noop,
					addTraceOperator: noop,
					setLastUsedQuery: noop,
					handleSetQueryData: noop,
					handleSetFormulaData: noop,
					handleSetQueryItemData: noop,
					handleSetConfig: noop,
					removeQueryBuilderEntityByIndex: noop,
					removeQueryTypeItemByIndex: noop,
					addNewBuilderQuery: noop,
					cloneQuery: noop,
					addNewFormula: noop,
					addNewQueryItem: noop,
					redirectWithQueryBuilderData: noop,
					handleRunQuery: noop,
					resetQuery: noop,
					updateAllQueriesOperators: (): Query => initialQueriesMap.metrics,
					updateQueriesData: (): Query => initialQueriesMap.metrics,
					initQueryBuilderData: noop,
					handleOnUnitsChange: noop,
				}}
			>
				<PreferenceContextProvider>
					<VirtuosoMockContext.Provider
						value={{ viewportHeight: 300, itemHeight: 100 }}
					>
						<LogsExplorer />
					</VirtuosoMockContext.Provider>
				</PreferenceContextProvider>
			</QueryBuilderContext.Provider>,
			undefined,
			{
				initialRoute: '/logs-explorer/?panelType=list&selectedExplorerView=list',
			},
		);

		expect(screen.getAllByTestId('mock-query-search')).toHaveLength(1);
	});

	it('frequency chart visibility and switch toggle', async () => {
		localStorage.setItem(LOCALSTORAGE.SHOW_FREQUENCY_CHART, 'true');
		const user = userEvent.setup();
		const { queryByText } = render(
			<PreferenceContextProvider>
				<LogsExplorer />
			</PreferenceContextProvider>,
			undefined,
			{
				initialRoute: '/logs-explorer/?panelType=list&selectedExplorerView=list',
			},
		);

		// check the presence of Frequency Chart
		expect(queryByText('Frequency chart')).toBeInTheDocument();

		// check the default state of the histogram toggle
		const histogramToggle = screen.getByTestId(FREQUENCY_CHART_TOGGLE_TEST_ID);
		expect(histogramToggle).toBeInTheDocument();
		expect(histogramToggle).toBeChecked();
		expect(queryByText(frequencyChartContent)).toBeInTheDocument();

		// toggle the chart and check it gets removed from the DOM
		await user.click(histogramToggle);
		expect(histogramToggle).not.toBeChecked();
		expect(queryByText(frequencyChartContent)).not.toBeInTheDocument();
	});
});
