import { QueryClient, QueryClientProvider } from 'react-query';
// eslint-disable-next-line no-restricted-imports
import { Provider } from 'react-redux';
import { fireEvent, render, screen, userEvent, within } from 'tests/test-utils';
import * as metricsService from 'api/generated/services/metrics';
import { MetrictypesTypeDTO } from 'api/generated/services/sigNoz.schemas';
import * as appContextHooks from 'providers/App/App';
import store from 'store';

import { LicenseEvent } from '../../../../types/api/licensesV3/getActive';
import QueryBuilder from '../QueryBuilder';
import {
	InspectionStep,
	SpaceAggregationOptions,
	TimeAggregationOptions,
} from '../types';

jest.mock('api/generated/services/metrics', () => ({
	useListMetrics: jest.fn().mockReturnValue({
		isFetching: false,
		isError: false,
		data: { data: { metrics: [] } },
	}),
	useUpdateMetricMetadata: jest.fn().mockReturnValue({
		mutate: jest.fn(),
		isLoading: false,
	}),
}));

jest.mock('hooks/useDebounce', () => ({
	__esModule: true,
	default: <T,>(value: T): T => value,
}));

jest.mock(
	'container/QueryBuilder/filters/OptionRenderer/OptionRenderer',
	() => ({
		__esModule: true,
		default: ({ value }: { value: string }): JSX.Element => (
			<span data-testid={`metric-option-${value}`}>{value}</span>
		),
	}),
);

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

const queryClient = new QueryClient();

const mockSetCurrentMetricName = jest.fn();
const mockSetAppliedMetricName = jest.fn();

describe('QueryBuilder', () => {
	const defaultProps = {
		currentMetricName: 'test_metric',
		setCurrentMetricName: mockSetCurrentMetricName,
		setAppliedMetricName: mockSetAppliedMetricName,
		spaceAggregationLabels: ['label1', 'label2'],
		currentMetricInspectionOptions: {
			timeAggregationInterval: 60,
			timeAggregationOption: TimeAggregationOptions.AVG,
			spaceAggregationLabels: [],
			spaceAggregationOption: SpaceAggregationOptions.AVG_BY,
			filterExpression: '',
		},
		dispatchMetricInspectionOptions: jest.fn(),
		metricType: MetrictypesTypeDTO.sum,
		inspectionStep: InspectionStep.TIME_AGGREGATION,
		inspectMetricsTimeSeries: [],
		currentQuery: {
			filters: {
				items: [],
				op: 'and',
			},
			filterExpression: '',
		} as any,
		setCurrentQuery: jest.fn(),
		isLoadingQueries: false,
		handleCancelQuery: jest.fn(),
	};

	beforeEach(() => {
		jest.clearAllMocks();
	});

	it('renders query builder with all components', () => {
		render(
			<QueryClientProvider client={queryClient}>
				<Provider store={store}>
					<QueryBuilder {...defaultProps} />
				</Provider>
			</QueryClientProvider>,
		);
		expect(screen.getByText('Query Builder')).toBeInTheDocument();
		expect(screen.getByTestId('metric-name-search')).toBeInTheDocument();
		expect(screen.getByTestId('metric-filters')).toBeInTheDocument();
		expect(screen.getByTestId('metric-time-aggregation')).toBeInTheDocument();
		expect(screen.getByTestId('metric-space-aggregation')).toBeInTheDocument();
	});

	it('should call setCurrentMetricName when metric name is selected', async () => {
		const user = userEvent.setup();
		(metricsService.useListMetrics as jest.Mock).mockReturnValue({
			isFetching: false,
			isError: false,
			data: {
				data: {
					metrics: [
						{
							metricName: 'test_metric_2',
							type: 'Sum',
							isMonotonic: true,
							description: '',
							temporality: 'cumulative',
							unit: '',
						},
					],
				},
			},
		});

		render(
			<QueryClientProvider client={queryClient}>
				<Provider store={store}>
					<QueryBuilder {...defaultProps} />
				</Provider>
			</QueryClientProvider>,
		);

		const metricNameSearch = screen.getByTestId('metric-name-search');
		expect(metricNameSearch).toBeInTheDocument();

		expect(screen.getByText('From')).toBeInTheDocument();

		await user.click(within(metricNameSearch).getByRole('combobox'));
		fireEvent.change(await screen.findByPlaceholderText(/search/i), {
			target: { value: 'test_metric_2' },
		});

		// Base UI prevents the row's pointerdown, which makes user-event skip the click.
		fireEvent.click(screen.getByTestId('metric-option-test_metric_2'));

		expect(mockSetCurrentMetricName).toHaveBeenCalledWith('test_metric_2');
	});

	it('should call setAppliedMetricName and apply inspection options when query is applied', async () => {
		const user = userEvent.setup();

		render(
			<QueryClientProvider client={queryClient}>
				<Provider store={store}>
					<QueryBuilder {...defaultProps} />
				</Provider>
			</QueryClientProvider>,
		);

		const applyQueryButton = screen.getByText('Run Query');
		await user.click(applyQueryButton);

		expect(mockSetCurrentMetricName).toHaveBeenCalledTimes(0);
		expect(mockSetAppliedMetricName).toHaveBeenCalledWith('test_metric');

		expect(defaultProps.dispatchMetricInspectionOptions).toHaveBeenCalledWith({
			type: 'APPLY_METRIC_INSPECTION_OPTIONS',
		});
	});
});
