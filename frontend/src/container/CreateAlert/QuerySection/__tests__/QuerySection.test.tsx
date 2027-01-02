import { QueryClient, QueryClientProvider } from 'react-query';
// eslint-disable-next-line no-restricted-imports
import { Provider } from 'react-redux';
import { render } from '@testing-library/react';
import { screen, userEvent } from 'tests/test-utils';
import { RuletypesRuleTypeDTO } from 'api/generated/services/sigNoz.schemas';
import { QueryParams } from 'constants/query';
import {
	initialClickHouseData,
	initialQueryPromQLData,
} from 'constants/queryBuilder';
import { logAlertDefaults } from 'container/CreateAlertRule/defaults';
import store from 'store';
import { TestRouter } from 'tests/router';
import { AlertTypes } from 'types/api/alerts/alertTypes';
import { EQueryType } from 'types/common/dashboard';
import { DataSource } from 'types/common/queryBuilder';

import { CreateAlertProvider } from '../../context';
import QuerySection from '../QuerySection';

jest.mock('uuid', () => ({
	v4: (): string => 'test-uuid-12345',
}));

const MOCK_UUID = 'test-uuid-12345';

jest.mock('hooks/queryBuilder/useQueryBuilder', () => ({
	useQueryBuilder: jest.fn(),
}));
jest.mock('uplot', () => {
	const paths = {
		spline: jest.fn(),
		bars: jest.fn(),
	};
	const uplotMock = jest.fn(() => ({
		paths,
	}));
	return {
		paths,
		default: uplotMock,
	};
});
jest.mock('react-redux', () => ({
	...jest.requireActual('react-redux'),
	useSelector: (): any => ({
		globalTime: {
			selectedTime: {
				startTime: 1713734400000,
				endTime: 1713738000000,
			},
			maxTime: 1713738000000,
			minTime: 1713734400000,
		},
	}),
}));
jest.mock(
	'container/FormAlertRules/QuerySection',
	() =>
		function MockQuerySectionComponent({
			queryCategory,
			alertType,
			panelType,
			setQueryCategory,
			isAnomalyDetection,
		}: any): JSX.Element {
			return (
				<div data-testid="query-section-component">
					<div data-testid="query-category">{queryCategory}</div>
					<div data-testid="is-anomaly-detection">{String(isAnomalyDetection)}</div>
					<div data-testid="alert-type">{alertType}</div>
					<div data-testid="panel-type">{panelType}</div>
					<button
						type="button"
						data-testid="change-to-promql"
						onClick={(): void => setQueryCategory(EQueryType.PROM)}
					>
						Change to PromQL
					</button>
					<button
						type="button"
						data-testid="change-to-query-builder"
						onClick={(): void => setQueryCategory(EQueryType.QUERY_BUILDER)}
					>
						Change to Query Builder
					</button>
					<button
						type="button"
						data-testid="change-to-clickhouse"
						onClick={(): void => setQueryCategory(EQueryType.CLICKHOUSE)}
					>
						Change to ClickHouse
					</button>
				</div>
			);
		},
);
jest.mock(
	'../ChartPreview',
	() =>
		function MockChartPreview(): JSX.Element {
			return <div data-testid="chart-preview">Chart Preview</div>;
		},
);
jest.mock(
	'../../Stepper',
	() =>
		function MockStepper({ stepNumber, label }: any): JSX.Element {
			return (
				<div data-testid="stepper">
					<div data-testid="step-number">{stepNumber}</div>
					<div data-testid="step-label">{label}</div>
				</div>
			);
		},
);

const mockUseQueryBuilder = {
	currentQuery: {
		queryType: 'query_builder',
		unit: 'requests/sec',
		builder: {
			queryData: [
				{
					dataSource: 'metrics',
				},
			],
		},
	},
	handleRunQuery: jest.fn(),
	redirectWithQueryBuilderData: jest.fn(),
};
const queryClient = new QueryClient({
	defaultOptions: {
		queries: {
			retry: false,
		},
	},
});
const renderQuerySection = (search = ''): ReturnType<typeof render> =>
	render(
		<Provider store={store}>
			<QueryClientProvider client={queryClient}>
				<TestRouter initialRoute={`/alerts/new${search}`}>
					<CreateAlertProvider initialAlertType={AlertTypes.METRICS_BASED_ALERT}>
						<QuerySection />
					</CreateAlertProvider>
				</TestRouter>
			</QueryClientProvider>
		</Provider>,
	);

const METRICS_TEXT = 'Metrics';
const QUERY_BUILDER_TEXT = 'query_builder';
const LOGS_TEXT = 'Logs';
const TRACES_TEXT = 'Traces';
const AI_TRACES_TEXT = 'AI Traces';
const ACTIVE_TAB_CLASS = 'active-tab';
const METRICS_TAB_TEST_ID = `query-section-tab-${AlertTypes.METRICS_BASED_ALERT}`;
const LOGS_TAB_TEST_ID = `query-section-tab-${AlertTypes.LOGS_BASED_ALERT}`;
const AI_TRACES_TAB_TEST_ID = `query-section-tab-${AlertTypes.AI_TRACES_BASED_ALERT}`;

describe('QuerySection', () => {
	const { useQueryBuilder } = jest.requireMock(
		'hooks/queryBuilder/useQueryBuilder',
	);

	beforeEach(() => {
		jest.clearAllMocks();
		useQueryBuilder.mockReturnValue(mockUseQueryBuilder);
	});

	it('renders the component with all required elements', () => {
		renderQuerySection();

		// Check if Stepper is rendered
		expect(screen.getByTestId('stepper')).toBeInTheDocument();
		expect(screen.getByTestId('step-number')).toHaveTextContent('1');
		expect(screen.getByTestId('step-label')).toHaveTextContent(
			'Define the query',
		);

		// Check if ChartPreview is rendered
		expect(screen.getByTestId('chart-preview')).toBeInTheDocument();

		// Check if QuerySectionComponent is rendered
		expect(screen.getByTestId('query-section-component')).toBeInTheDocument();
		expect(screen.getByTestId('query-category')).toHaveTextContent(
			QUERY_BUILDER_TEXT,
		);
		expect(screen.getByTestId('alert-type')).toHaveTextContent(
			AlertTypes.METRICS_BASED_ALERT,
		);
		expect(screen.getByTestId('panel-type')).toHaveTextContent('graph');
	});

	it('renders all three alert type tabs', () => {
		renderQuerySection();

		// Check if all tabs are rendered
		expect(screen.getByText(METRICS_TEXT)).toBeInTheDocument();
		expect(screen.getByText('Logs')).toBeInTheDocument();
		expect(screen.getByText('Traces')).toBeInTheDocument();

		// Check if icons are rendered
		expect(screen.getByTestId('metrics-view')).toBeInTheDocument();
		expect(screen.getByTestId('logs-view')).toBeInTheDocument();
		expect(screen.getByTestId('traces-view')).toBeInTheDocument();
	});

	it('shows Metrics tab as active by default', () => {
		renderQuerySection();

		expect(screen.getByTestId(METRICS_TAB_TEST_ID)).toHaveClass(ACTIVE_TAB_CLASS);
	});

	it('keeps Metrics active and restricts query types for anomaly alerts', () => {
		renderQuerySection(`?${QueryParams.ruleType}=anomaly_rule`);

		expect(screen.getByTestId(METRICS_TAB_TEST_ID)).toHaveClass(ACTIVE_TAB_CLASS);
		expect(screen.getByTestId('is-anomaly-detection')).toHaveTextContent('true');
	});

	it('stays on the anomaly alert when its active Metrics tab is clicked', async () => {
		const user = userEvent.setup();
		renderQuerySection(`?${QueryParams.ruleType}=anomaly_rule`);

		await user.click(screen.getByText(METRICS_TEXT));

		expect(
			mockUseQueryBuilder.redirectWithQueryBuilderData,
		).not.toHaveBeenCalled();
		expect(screen.getByTestId('is-anomaly-detection')).toHaveTextContent('true');
	});

	it('handles alert type change when clicking on different tabs', async () => {
		const user = userEvent.setup();
		renderQuerySection();

		// Click on Logs tab
		const logsTab = screen.getByText(LOGS_TEXT);
		await user.click(logsTab);

		// Verify that redirectWithQueryBuilderData was called with correct data
		expect(mockUseQueryBuilder.redirectWithQueryBuilderData).toHaveBeenCalledWith(
			expect.any(Object),
			{
				[QueryParams.alertType]: AlertTypes.LOGS_BASED_ALERT,
				[QueryParams.ruleType]: RuletypesRuleTypeDTO.threshold_rule,
			},
			undefined,
			true,
		);

		// Click on Traces tab
		const tracesTab = screen.getByText(TRACES_TEXT);
		await user.click(tracesTab);

		// Verify that redirectWithQueryBuilderData was called with correct data
		expect(mockUseQueryBuilder.redirectWithQueryBuilderData).toHaveBeenCalledWith(
			expect.any(Object),
			{
				[QueryParams.alertType]: AlertTypes.TRACES_BASED_ALERT,
				[QueryParams.ruleType]: RuletypesRuleTypeDTO.threshold_rule,
			},
			undefined,
			true,
		);
	});

	it('updates active tab when alert type changes', async () => {
		const user = userEvent.setup();
		renderQuerySection();

		// Initially Metrics should be active
		const metricsTab = screen.getByTestId(METRICS_TAB_TEST_ID);
		expect(metricsTab).toHaveClass(ACTIVE_TAB_CLASS);

		// Click on Logs tab
		const logsTab = screen.getByTestId(LOGS_TAB_TEST_ID);
		await user.click(logsTab);

		// Logs should now be active
		expect(logsTab).toHaveClass(ACTIVE_TAB_CLASS);
		expect(metricsTab).not.toHaveClass(ACTIVE_TAB_CLASS);
	});

	it('passes correct props to QuerySectionComponent', () => {
		renderQuerySection();

		// Check if the component receives the correct props
		expect(screen.getByTestId('query-category')).toHaveTextContent(
			QUERY_BUILDER_TEXT,
		);
		expect(screen.getByTestId('alert-type')).toHaveTextContent(
			AlertTypes.METRICS_BASED_ALERT,
		);
		expect(screen.getByTestId('panel-type')).toHaveTextContent('graph');
	});

	it('handles multiple rapid tab clicks correctly', async () => {
		const user = userEvent.setup();
		renderQuerySection();

		const logsTab = screen.getByText('Logs');
		const tracesTab = screen.getByText('Traces');

		// Rapidly click on different tabs
		await user.click(logsTab);
		await user.click(tracesTab);
		await user.click(logsTab);

		// Should have called redirectWithQueryBuilderData 3 times
		expect(
			mockUseQueryBuilder.redirectWithQueryBuilderData,
		).toHaveBeenCalledTimes(3);
	});

	it('maintains tab state correctly after interactions', async () => {
		const user = userEvent.setup();
		renderQuerySection();

		// Click on Logs tab
		const logsTab = screen.getByTestId(LOGS_TAB_TEST_ID);
		await user.click(logsTab);

		// Verify Logs is active
		expect(logsTab).toHaveClass(ACTIVE_TAB_CLASS);

		// Click back to Metrics
		const metricsTab = screen.getByTestId(METRICS_TAB_TEST_ID);
		await user.click(metricsTab);

		// Verify Metrics is active again
		expect(metricsTab).toHaveClass(ACTIVE_TAB_CLASS);
		expect(logsTab).not.toHaveClass(ACTIVE_TAB_CLASS);
	});

	it('updates the query data when the alert type changes', async () => {
		const user = userEvent.setup();
		renderQuerySection();

		const metricsTab = screen.getByText(METRICS_TEXT);
		await user.click(metricsTab);

		const result = mockUseQueryBuilder.redirectWithQueryBuilderData.mock.calls[0];

		expect(result[0]).toStrictEqual({
			id: MOCK_UUID,
			queryType: EQueryType.QUERY_BUILDER,
			unit: undefined,
			builder: {
				queryData: [
					expect.objectContaining({
						dataSource: DataSource.METRICS,
						queryName: 'A',
					}),
				],
				queryFormulas: [],
				queryTraceOperator: [],
			},
			promql: [initialQueryPromQLData],
			clickhouse_sql: [initialClickHouseData],
		});

		expect(result[1]).toStrictEqual({
			[QueryParams.alertType]: AlertTypes.METRICS_BASED_ALERT,
			[QueryParams.ruleType]: RuletypesRuleTypeDTO.threshold_rule,
		});
	});

	it('renders the AI traces alert type tab', () => {
		renderQuerySection();

		expect(screen.getByTestId(AI_TRACES_TAB_TEST_ID)).toHaveTextContent(
			AI_TRACES_TEXT,
		);
		expect(screen.getByTestId('ai-traces-view')).toBeInTheDocument();
	});

	it('loads the AI default into the AI slot when the AI traces tab is clicked', async () => {
		const user = userEvent.setup();
		renderQuerySection();

		await user.click(screen.getByTestId(AI_TRACES_TAB_TEST_ID));

		const [query, params] =
			mockUseQueryBuilder.redirectWithQueryBuilderData.mock.calls[0];

		expect(params).toStrictEqual({
			[QueryParams.alertType]: AlertTypes.AI_TRACES_BASED_ALERT,
			[QueryParams.ruleType]: RuletypesRuleTypeDTO.threshold_rule,
		});
		expect(query.queryType).toBe(EQueryType.AI_QUERY_BUILDER);
		expect(query.builder.queryData).toHaveLength(0);
		expect(query.builder_ai_query.queryData[0].dataSource).toBe(
			DataSource.TRACES,
		);
	});

	it('updates the query data when the query type changes from query_builder to promql', async () => {
		const user = userEvent.setup();
		renderQuerySection();

		const changeToPromQLButton = screen.getByTestId('change-to-promql');
		await user.click(changeToPromQLButton);

		expect(
			mockUseQueryBuilder.redirectWithQueryBuilderData,
		).toHaveBeenCalledTimes(1);

		const [queryArg] =
			mockUseQueryBuilder.redirectWithQueryBuilderData.mock.calls[0];

		expect(queryArg).toStrictEqual({
			...mockUseQueryBuilder.currentQuery,
			queryType: EQueryType.PROM,
		});

		expect(mockUseQueryBuilder.redirectWithQueryBuilderData).toHaveBeenCalledWith(
			queryArg,
		);
	});

	it('updates the query data when switching from promql to query_builder for logs', async () => {
		const user = userEvent.setup();

		const mockCurrentQueryWithPromQL = {
			...mockUseQueryBuilder.currentQuery,
			queryType: EQueryType.PROM,
			builder: {
				queryData: [
					{
						dataSource: DataSource.LOGS,
					},
				],
			},
		};

		useQueryBuilder.mockReturnValue({
			...mockUseQueryBuilder,
			currentQuery: mockCurrentQueryWithPromQL,
		});

		render(
			<Provider store={store}>
				<QueryClientProvider client={queryClient}>
					<TestRouter>
						<CreateAlertProvider initialAlertType={AlertTypes.LOGS_BASED_ALERT}>
							<QuerySection />
						</CreateAlertProvider>
					</TestRouter>
				</QueryClientProvider>
			</Provider>,
		);

		const changeToQueryBuilderButton = screen.getByTestId(
			'change-to-query-builder',
		);
		await user.click(changeToQueryBuilderButton);

		expect(
			mockUseQueryBuilder.redirectWithQueryBuilderData,
		).toHaveBeenCalledTimes(1);

		const [queryArg] =
			mockUseQueryBuilder.redirectWithQueryBuilderData.mock.calls[0];

		expect(queryArg).toStrictEqual({
			...mockCurrentQueryWithPromQL,
			queryType: EQueryType.QUERY_BUILDER,
		});

		expect(mockUseQueryBuilder.redirectWithQueryBuilderData).toHaveBeenCalledWith(
			queryArg,
		);
	});

	it('updates the query data when switching from clickhouse_sql to query_builder for traces', async () => {
		const user = userEvent.setup();

		const mockCurrentQueryWithClickhouseSQL = {
			...mockUseQueryBuilder.currentQuery,
			queryType: EQueryType.CLICKHOUSE,
			builder: {
				queryData: [
					{
						dataSource: DataSource.TRACES,
					},
				],
			},
		};

		useQueryBuilder.mockReturnValue({
			...mockUseQueryBuilder,
			currentQuery: mockCurrentQueryWithClickhouseSQL,
		});

		render(
			<Provider store={store}>
				<QueryClientProvider client={queryClient}>
					<TestRouter>
						<CreateAlertProvider initialAlertType={AlertTypes.TRACES_BASED_ALERT}>
							<QuerySection />
						</CreateAlertProvider>
					</TestRouter>
				</QueryClientProvider>
			</Provider>,
		);

		const changeToQueryBuilderButton = screen.getByTestId(
			'change-to-query-builder',
		);
		await user.click(changeToQueryBuilderButton);

		expect(
			mockUseQueryBuilder.redirectWithQueryBuilderData,
		).toHaveBeenCalledTimes(1);

		const [queryArg] =
			mockUseQueryBuilder.redirectWithQueryBuilderData.mock.calls[0];

		expect(queryArg).toStrictEqual({
			...mockCurrentQueryWithClickhouseSQL,
			queryType: EQueryType.QUERY_BUILDER,
		});

		expect(mockUseQueryBuilder.redirectWithQueryBuilderData).toHaveBeenCalledWith(
			queryArg,
		);
	});

	it('fills the default ClickHouse query when switching an existing builder alert to ClickHouse', async () => {
		const user = userEvent.setup();
		const savedBuilderQuery = {
			...mockUseQueryBuilder.currentQuery,
			queryType: EQueryType.QUERY_BUILDER,
			builder: {
				queryData: [
					{
						dataSource: DataSource.LOGS,
					},
				],
			},
			clickhouse_sql: [],
			promql: [],
		};

		useQueryBuilder.mockReturnValue({
			...mockUseQueryBuilder,
			currentQuery: savedBuilderQuery,
		});

		render(
			<Provider store={store}>
				<QueryClientProvider client={queryClient}>
					<TestRouter>
						<CreateAlertProvider initialAlertType={AlertTypes.LOGS_BASED_ALERT}>
							<QuerySection />
						</CreateAlertProvider>
					</TestRouter>
				</QueryClientProvider>
			</Provider>,
		);

		await user.click(screen.getByTestId('change-to-clickhouse'));

		expect(
			mockUseQueryBuilder.redirectWithQueryBuilderData,
		).toHaveBeenCalledTimes(1);

		const [queryArg] =
			mockUseQueryBuilder.redirectWithQueryBuilderData.mock.calls[0];
		const defaultClickHouseQuery =
			logAlertDefaults.condition.compositeQuery.chQueries?.A;

		expect(queryArg.queryType).toBe(EQueryType.CLICKHOUSE);
		expect(queryArg.clickhouse_sql).toStrictEqual([
			{
				...defaultClickHouseQuery,
				name: 'A',
			},
		]);
	});

	it('preserves an existing saved ClickHouse query when switching to ClickHouse', async () => {
		const user = userEvent.setup();
		const savedClickHouseQuery = {
			name: 'A',
			query: 'SELECT count() AS value FROM signoz_logs.distributed_logs_v2',
			legend: '',
			disabled: false,
		};
		const savedBuilderQuery = {
			...mockUseQueryBuilder.currentQuery,
			queryType: EQueryType.QUERY_BUILDER,
			builder: {
				queryData: [
					{
						dataSource: DataSource.LOGS,
					},
				],
			},
			clickhouse_sql: [savedClickHouseQuery],
			promql: [],
		};

		useQueryBuilder.mockReturnValue({
			...mockUseQueryBuilder,
			currentQuery: savedBuilderQuery,
		});

		render(
			<Provider store={store}>
				<QueryClientProvider client={queryClient}>
					<TestRouter>
						<CreateAlertProvider initialAlertType={AlertTypes.LOGS_BASED_ALERT}>
							<QuerySection />
						</CreateAlertProvider>
					</TestRouter>
				</QueryClientProvider>
			</Provider>,
		);

		await user.click(screen.getByTestId('change-to-clickhouse'));

		expect(
			mockUseQueryBuilder.redirectWithQueryBuilderData,
		).toHaveBeenCalledTimes(1);

		const [queryArg] =
			mockUseQueryBuilder.redirectWithQueryBuilderData.mock.calls[0];

		expect(queryArg).toStrictEqual({
			...savedBuilderQuery,
			queryType: EQueryType.CLICKHOUSE,
		});
	});
});
