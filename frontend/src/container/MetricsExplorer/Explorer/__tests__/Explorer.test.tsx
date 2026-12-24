import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
// eslint-disable-next-line no-restricted-imports
import { Provider } from 'react-redux';
import { render, screen } from '@testing-library/react';
import {
	type DataViewDTO,
	KnownAssistantSurfaceDTO,
} from '@signozhq/noz-client';
import {
	MetrictypesTemporalityDTO,
	MetrictypesTypeDTO,
} from 'api/generated/services/sigNoz.schemas';
import { initialQueriesMap, PANEL_TYPES } from 'constants/queryBuilder';
import { snapshotAssistantContext } from 'container/AIAssistant/pageContext/store/usePageContextStore';
import * as useOptionsMenuHooks from 'container/OptionsMenu';
import * as useQueryBuilderHooks from 'hooks/queryBuilder/useQueryBuilder';
import * as useHandleExplorerTabChangeHooks from 'hooks/useHandleExplorerTabChange';
import { NuqsAdapter } from 'nuqs/adapters/react-router/v7';
import * as appContextHooks from 'providers/App/App';
import { ErrorModalProvider } from 'providers/ErrorModalProvider';
import { PreferenceContextProvider } from 'providers/preferences/context/PreferenceContextProvider';
import * as timezoneHooks from 'providers/Timezone';
import store from 'store';
import { TestRouter } from 'tests/router';
import { LicenseEvent } from 'types/api/licensesV3/getActive';
import { BaseAutocompleteData } from 'types/api/queryBuilder/queryAutocompleteResponse';
import { DataSource, QueryBuilderContextType } from 'types/common/queryBuilder';

import Explorer from '../Explorer';
import * as useGetMetricsHooks from '../utils';
import { MOCK_METRIC_METADATA } from './testUtils';

const queryClient = new QueryClient();
const mockUpdateAllQueriesOperators = jest
	.fn()
	.mockReturnValue(initialQueriesMap[DataSource.METRICS]);
const mockHandleSetConfig = jest.fn();
const mockHandleExplorerTabChange = jest.fn();
const mockUseQueryBuilderData = {
	handleRunQuery: jest.fn(),
	stagedQuery: initialQueriesMap[DataSource.METRICS],
	panelType: PANEL_TYPES.TIME_SERIES,
	updateAllQueriesOperators: mockUpdateAllQueriesOperators,
	currentQuery: initialQueriesMap[DataSource.METRICS],
	resetQuery: jest.fn(),
	redirectWithQueryBuilderData: jest.fn(),
	handleSetQueryData: jest.fn(),
	handleSetFormulaData: jest.fn(),
	handleSetQueryItemData: jest.fn(),
	handleSetConfig: mockHandleSetConfig,
	removeQueryBuilderEntityByIndex: jest.fn(),
	removeQueryTypeItemByIndex: jest.fn(),
	isDefaultQuery: jest.fn(),
};

jest.mock('hooks/useDimensions', () => ({
	useResizeObserver: (): { width: number; height: number } => ({
		width: 800,
		height: 400,
	}),
}));
jest.mock('@tanstack/react-query', () => ({
	...jest.requireActual('@tanstack/react-query'),
	useQueryClient: jest.fn().mockReturnValue({
		getQueriesData: jest.fn(),
	}),
}));
jest.mock('hooks/useSafeNavigate', () => ({
	useSafeNavigate: (): any => ({
		safeNavigate: jest.fn(),
	}),
}));
jest.mock('hooks/useNotifications', () => ({
	useNotifications: (): any => ({
		notifications: {
			error: jest.fn(),
		},
	}),
}));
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

jest.spyOn(useOptionsMenuHooks, 'useOptionsMenu').mockReturnValue({
	options: {
		selectColumns: [],
	},
} as any);
jest.spyOn(timezoneHooks, 'useTimezone').mockReturnValue({
	timezone: {
		offset: 0,
	},
	browserTimezone: {
		offset: 0,
	},
} as any);
jest.spyOn(appContextHooks, 'useAppContext').mockReturnValue({
	user: {
		role: 'admin',
	},
	activeLicenseV3: {
		event_queue: {
			created_at: '0',
			event: LicenseEvent.NO_EVENT,
			scheduled_at: '0',
			status: '',
			updated_at: '0',
		},
		license: {
			license_key: 'test-license-key',
			license_type: 'trial',
			org_id: 'test-org-id',
			plan_id: 'test-plan-id',
			plan_name: 'test-plan-name',
			plan_type: 'trial',
			plan_version: 'test-plan-version',
		},
	},
} as any);
jest.spyOn(useQueryBuilderHooks, 'useQueryBuilder').mockReturnValue({
	...mockUseQueryBuilderData,
} as any);
jest
	.spyOn(useHandleExplorerTabChangeHooks, 'useHandleExplorerTabChange')
	.mockReturnValue({
		handleExplorerTabChange: mockHandleExplorerTabChange,
	});

const Y_AXIS_UNIT_SELECTOR_TEST_ID = 'y-axis-unit-selector';

function renderExplorer(initialRoute = '/'): void {
	render(
		<QueryClientProvider client={queryClient}>
			<TestRouter initialRoute={initialRoute}>
				<NuqsAdapter>
					<Provider store={store}>
						<ErrorModalProvider>
							<PreferenceContextProvider>
								<Explorer />
							</PreferenceContextProvider>
						</ErrorModalProvider>
					</Provider>
				</NuqsAdapter>
			</TestRouter>
		</QueryClientProvider>,
	);
}

function assistantView(): DataViewDTO | undefined {
	return snapshotAssistantContext({
		surface: KnownAssistantSurfaceDTO.metricexplorer,
		activeViewPath: [],
	})?.state?.dataViews?.[0];
}

describe('Explorer', () => {
	beforeEach(() => {
		jest.clearAllMocks();
	});

	it('should enable one chart per query toggle when oneChartPerQuery=true in URL', () => {
		jest.spyOn(useGetMetricsHooks, 'useGetMetrics').mockReturnValue({
			isLoading: false,
			isError: false,
			metrics: [MOCK_METRIC_METADATA, MOCK_METRIC_METADATA],
		});

		renderExplorer('/?isOneChartPerQueryEnabled=true');

		const toggle = screen.getByRole('switch');
		expect(toggle).toBeChecked();
	});

	it('should disable one chart per query toggle when oneChartPerQuery=false in URL', () => {
		jest.spyOn(useGetMetricsHooks, 'useGetMetrics').mockReturnValue({
			isLoading: false,
			isError: false,
			metrics: [MOCK_METRIC_METADATA, MOCK_METRIC_METADATA],
		});

		renderExplorer('/?isOneChartPerQueryEnabled=false');

		const toggle = screen.getByRole('switch');
		expect(toggle).not.toBeChecked();
	});

	it('sends the assistant the query the chart ran', () => {
		jest.spyOn(useGetMetricsHooks, 'useGetMetrics').mockReturnValue({
			isLoading: false,
			isError: false,
			metrics: [MOCK_METRIC_METADATA, MOCK_METRIC_METADATA],
		});

		renderExplorer('/?isOneChartPerQueryEnabled=false');

		expect(assistantView()).toMatchObject({
			key: 'metric_chart',
			shape: 'timeseries',
			query: { requestType: 'time_series' },
		});
	});

	it('sends the assistant no query while each query has its own chart', () => {
		jest.spyOn(useGetMetricsHooks, 'useGetMetrics').mockReturnValue({
			isLoading: false,
			isError: false,
			metrics: [MOCK_METRIC_METADATA, MOCK_METRIC_METADATA],
		});

		renderExplorer('/?isOneChartPerQueryEnabled=true');

		expect(assistantView()).toMatchObject({ key: 'metric_chart' });
		expect(assistantView()?.query).toBeUndefined();
	});

	it('should not render y axis unit selector for single metric which has a unit', () => {
		jest.spyOn(useGetMetricsHooks, 'useGetMetrics').mockReturnValue({
			isLoading: false,
			isError: false,
			metrics: [MOCK_METRIC_METADATA],
		});

		renderExplorer();

		const yAxisUnitSelector = screen.queryByTestId(Y_AXIS_UNIT_SELECTOR_TEST_ID);
		expect(yAxisUnitSelector).not.toBeInTheDocument();
	});

	it('should not render y axis unit selector for mutliple metrics with same unit', () => {
		jest.spyOn(useGetMetricsHooks, 'useGetMetrics').mockReturnValue({
			isLoading: false,
			isError: false,
			metrics: [MOCK_METRIC_METADATA, MOCK_METRIC_METADATA],
		});

		renderExplorer('/?isOneChartPerQueryEnabled=true');

		const yAxisUnitSelector = screen.queryByTestId(Y_AXIS_UNIT_SELECTOR_TEST_ID);
		expect(yAxisUnitSelector).not.toBeInTheDocument();
	});

	it('one chart per query toggle should be forced on and disabled when multiple metrics have different units', () => {
		const mockQueryData = {
			...initialQueriesMap[DataSource.METRICS].builder.queryData[0],
			aggregateAttribute: {
				...(initialQueriesMap[DataSource.METRICS].builder.queryData[0]
					.aggregateAttribute as BaseAutocompleteData),
				key: 'metric1',
			},
		};
		const mockStagedQueryWithMultipleQueries = {
			...initialQueriesMap[DataSource.METRICS],
			builder: {
				...initialQueriesMap[DataSource.METRICS].builder,
				queryData: [mockQueryData, mockQueryData],
			},
		};

		jest.spyOn(useQueryBuilderHooks, 'useQueryBuilder').mockReturnValue({
			...mockUseQueryBuilderData,
			stagedQuery: mockStagedQueryWithMultipleQueries,
		} as Partial<QueryBuilderContextType> as QueryBuilderContextType);

		jest.spyOn(useGetMetricsHooks, 'useGetMetrics').mockReturnValue({
			isLoading: false,
			isError: false,
			metrics: [
				{ ...MOCK_METRIC_METADATA, unit: 'seconds' },
				{ ...MOCK_METRIC_METADATA, unit: 'bytes' },
			],
		});

		renderExplorer('/?isOneChartPerQueryEnabled=false');

		const oneChartPerQueryToggle = screen.getByRole('switch');
		expect(oneChartPerQueryToggle).toBeChecked();
		expect(oneChartPerQueryToggle).toHaveAttribute('aria-disabled', 'true');
	});

	it('should render empty y axis unit selector for a single metric with no unit', () => {
		jest.spyOn(useGetMetricsHooks, 'useGetMetrics').mockReturnValue({
			isLoading: false,
			isError: false,
			metrics: [
				{
					type: MetrictypesTypeDTO.sum,
					description: 'metric1 description',
					unit: '',
					temporality: MetrictypesTemporalityDTO.cumulative,
					isMonotonic: true,
				},
			],
		});

		renderExplorer();

		const yAxisUnitSelector = screen.queryByTestId(Y_AXIS_UNIT_SELECTOR_TEST_ID);
		expect(yAxisUnitSelector).toBeInTheDocument();
		expect(yAxisUnitSelector).toHaveTextContent('Please select a unit');
	});

	it('one chart per query should be off and disabled when there is only one query', () => {
		jest.spyOn(useGetMetricsHooks, 'useGetMetrics').mockReturnValue({
			isLoading: false,
			isError: false,
			metrics: [MOCK_METRIC_METADATA],
		});

		renderExplorer();

		const oneChartPerQueryToggle = screen.getByRole('switch');
		expect(oneChartPerQueryToggle).not.toBeChecked();
		expect(oneChartPerQueryToggle).toHaveAttribute('aria-disabled', 'true');
	});

	it('one chart per query should enabled by default when there are multiple metrics with the same unit', () => {
		const mockQueryData = {
			...initialQueriesMap[DataSource.METRICS].builder.queryData[0],
			aggregateAttribute: {
				...(initialQueriesMap[DataSource.METRICS].builder.queryData[0]
					.aggregateAttribute as BaseAutocompleteData),
				key: 'metric1',
			},
		};
		const mockStagedQueryWithMultipleQueries = {
			...initialQueriesMap[DataSource.METRICS],
			builder: {
				...initialQueriesMap[DataSource.METRICS].builder,
				queryData: [mockQueryData, mockQueryData],
			},
		};

		jest.spyOn(useQueryBuilderHooks, 'useQueryBuilder').mockReturnValue({
			...mockUseQueryBuilderData,
			stagedQuery: mockStagedQueryWithMultipleQueries,
		} as Partial<QueryBuilderContextType> as QueryBuilderContextType);

		jest.spyOn(useGetMetricsHooks, 'useGetMetrics').mockReturnValue({
			isLoading: false,
			isError: false,
			metrics: [MOCK_METRIC_METADATA, MOCK_METRIC_METADATA],
		});

		renderExplorer();

		const oneChartPerQueryToggle = screen.getByRole('switch');
		expect(oneChartPerQueryToggle).not.toHaveAttribute('aria-disabled', 'true');
	});

	it('one chart per query toggle should be enabled when multiple metrics have no unit', () => {
		const metricWithNoUnit = {
			type: MetrictypesTypeDTO.sum,
			description: 'metric without unit',
			unit: '',
			temporality: MetrictypesTemporalityDTO.cumulative,
			isMonotonic: true,
		};
		const mockQueryData = {
			...initialQueriesMap[DataSource.METRICS].builder.queryData[0],
			aggregateAttribute: {
				...(initialQueriesMap[DataSource.METRICS].builder.queryData[0]
					.aggregateAttribute as BaseAutocompleteData),
				key: 'metric1',
			},
		};
		const mockStagedQueryWithMultipleQueries = {
			...initialQueriesMap[DataSource.METRICS],
			builder: {
				...initialQueriesMap[DataSource.METRICS].builder,
				queryData: [mockQueryData, mockQueryData],
			},
		};

		jest.spyOn(useQueryBuilderHooks, 'useQueryBuilder').mockReturnValue({
			...mockUseQueryBuilderData,
			stagedQuery: mockStagedQueryWithMultipleQueries,
		} as Partial<QueryBuilderContextType> as QueryBuilderContextType);

		jest.spyOn(useGetMetricsHooks, 'useGetMetrics').mockReturnValue({
			isLoading: false,
			isError: false,
			metrics: [metricWithNoUnit, metricWithNoUnit],
		});

		renderExplorer('/?isOneChartPerQueryEnabled=false');

		const oneChartPerQueryToggle = screen.getByRole('switch');
		// Toggle should be enabled (not forced/disabled) since both metrics
		// have the same unit (no unit) and should be viewable on the same graph
		expect(oneChartPerQueryToggle).not.toHaveAttribute('aria-disabled', 'true');
		expect(oneChartPerQueryToggle).not.toBeChecked();
	});

	describe('loading saved views with v5 query format', () => {
		const EMPTY_STATE_TEXT = 'Select a metric and run a query to see the results';

		it('should show empty state when no metric is selected', () => {
			jest.spyOn(useGetMetricsHooks, 'useGetMetrics').mockReturnValue({
				isLoading: false,
				isError: false,
				metrics: [],
			});
			jest.spyOn(useQueryBuilderHooks, 'useQueryBuilder').mockReturnValue({
				...mockUseQueryBuilderData,
			} as any);

			renderExplorer();

			expect(screen.getByText(EMPTY_STATE_TEXT)).toBeInTheDocument();
		});

		it('should not show empty state when saved view has v5 aggregations format', () => {
			jest.spyOn(useGetMetricsHooks, 'useGetMetrics').mockReturnValue({
				isLoading: false,
				isError: false,
				metrics: [MOCK_METRIC_METADATA],
			});

			// saved view loaded back from v5 format
			// aggregateAttribute.key is empty (lost in v3/v4 -> v5 -> v3/v4 round trip)
			// but aggregations[0].metricName has metric name
			// TODO(srikanthccv): remove this mess
			const mockQueryData = {
				...initialQueriesMap[DataSource.METRICS].builder.queryData[0],
				aggregateAttribute: {
					...(initialQueriesMap[DataSource.METRICS].builder.queryData[0]
						.aggregateAttribute as BaseAutocompleteData),
					key: '',
				},
				aggregations: [
					{
						metricName: 'http_requests_total',
						temporality: 'cumulative',
						timeAggregation: 'rate',
						spaceAggregation: 'sum',
					},
				],
			};
			jest.spyOn(useQueryBuilderHooks, 'useQueryBuilder').mockReturnValue({
				...mockUseQueryBuilderData,
				stagedQuery: {
					...initialQueriesMap[DataSource.METRICS],
					builder: {
						...initialQueriesMap[DataSource.METRICS].builder,
						queryData: [mockQueryData],
					},
				},
			} as Partial<QueryBuilderContextType> as QueryBuilderContextType);

			renderExplorer();

			expect(screen.queryByText(EMPTY_STATE_TEXT)).not.toBeInTheDocument();
		});

		it('should not show empty state when query uses v3 aggregateAttribute format', () => {
			jest.spyOn(useGetMetricsHooks, 'useGetMetrics').mockReturnValue({
				isLoading: false,
				isError: false,
				metrics: [MOCK_METRIC_METADATA],
			});

			const mockQueryData = {
				...initialQueriesMap[DataSource.METRICS].builder.queryData[0],
				aggregateAttribute: {
					...(initialQueriesMap[DataSource.METRICS].builder.queryData[0]
						.aggregateAttribute as BaseAutocompleteData),
					key: 'system_cpu_usage',
				},
			};
			jest.spyOn(useQueryBuilderHooks, 'useQueryBuilder').mockReturnValue({
				...mockUseQueryBuilderData,
				stagedQuery: {
					...initialQueriesMap[DataSource.METRICS],
					builder: {
						...initialQueriesMap[DataSource.METRICS].builder,
						queryData: [mockQueryData],
					},
				},
			} as Partial<QueryBuilderContextType> as QueryBuilderContextType);

			renderExplorer();

			expect(screen.queryByText(EMPTY_STATE_TEXT)).not.toBeInTheDocument();
		});
	});
});
