import { QueryClient, QueryClientProvider } from 'react-query';
// eslint-disable-next-line no-restricted-imports
import { Provider } from 'react-redux';
import { render, screen } from '@testing-library/react';
import { KnownAssistantSurfaceDTO } from '@signozhq/noz-client';
import * as metricsGeneratedAPI from 'api/generated/services/metrics';
import { MetrictypesTypeDTO } from 'api/generated/services/sigNoz.schemas';
import { snapshotAssistantContext } from 'container/AIAssistant/pageContext/store/usePageContextStore';
import * as appContextHooks from 'providers/App/App';
import TimezoneProvider from 'providers/Timezone';
import store from 'store';

import { LicenseEvent } from '../../../../types/api/licensesV3/getActive';
import { INITIAL_INSPECT_METRICS_OPTIONS } from '../constants';
import Inspect from '../Inspect';
import {
	InspectionStep,
	InspectMetricsSeries,
	UseInspectMetricsReturnData,
} from '../types';
import * as useInspectMetricsModule from '../useInspectMetrics';

const queryClient = new QueryClient();
const mockTimeSeries: InspectMetricsSeries[] = [
	{
		strokeColor: '#000',
		title: 'Series 1',
		values: [
			{ timestamp: 1234567890000, value: '10' },
			{ timestamp: 1234567891000, value: '20' },
		],
		labels: { label1: 'value1' },
	},
];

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

jest.spyOn(metricsGeneratedAPI, 'useGetMetricMetadata').mockReturnValue({
	data: {
		data: {
			type: MetrictypesTypeDTO.gauge,
			unit: '',
			description: '',
			temporality: '',
			isMonotonic: false,
		},
		status: 'success',
	},
} as any);

const mockResizeObserver = jest.fn();
mockResizeObserver.mockImplementation(() => ({
	observe: (): void => undefined,
	unobserve: (): void => undefined,
	disconnect: (): void => undefined,
}));
window.ResizeObserver = mockResizeObserver;

const baseHookReturn: UseInspectMetricsReturnData = {
	inspectMetricsTimeSeries: [],
	isInspectMetricsLoading: false,
	isInspectMetricsError: false,
	formattedInspectMetricsTimeSeries: [[], []],
	spaceAggregationLabels: [],
	metricInspectionOptions: INITIAL_INSPECT_METRICS_OPTIONS,
	dispatchMetricInspectionOptions: jest.fn(),
	inspectionStep: InspectionStep.COMPLETED,
	isInspectMetricsRefetching: false,
	spaceAggregatedSeriesMap: new Map(),
	aggregatedTimeSeries: [],
	timeAggregatedSeriesMap: new Map(),
	reset: jest.fn(),
};

describe('Inspect', () => {
	const defaultProps = {
		metricName: 'test_metric',
		isOpen: true,
		onClose: jest.fn(),
	};

	beforeEach(() => {
		jest.clearAllMocks();
	});

	it('renders all components', () => {
		jest.spyOn(useInspectMetricsModule, 'useInspectMetrics').mockReturnValue({
			...baseHookReturn,
			inspectMetricsTimeSeries: mockTimeSeries,
			aggregatedTimeSeries: mockTimeSeries,
		});

		render(
			<QueryClientProvider client={queryClient}>
				<Provider store={store}>
					<TimezoneProvider>
						<Inspect {...defaultProps} />
					</TimezoneProvider>
				</Provider>
			</QueryClientProvider>,
		);

		expect(screen.getByText('test_metric')).toBeInTheDocument();
		expect(screen.getByRole('switch')).toBeInTheDocument(); // Graph/Table view switch
		expect(screen.getByText('Query Builder')).toBeInTheDocument();
	});

	it('adds the inspected metric to the assistant page', () => {
		jest
			.spyOn(useInspectMetricsModule, 'useInspectMetrics')
			.mockReturnValue(baseHookReturn);

		render(
			<QueryClientProvider client={queryClient}>
				<Provider store={store}>
					<Inspect {...defaultProps} />
				</Provider>
			</QueryClientProvider>,
		);

		expect(
			snapshotAssistantContext({
				surface: KnownAssistantSurfaceDTO.metricsummary,
				activeViewPath: [],
			})?.activePaths,
		).toStrictEqual([
			{
				focused: true,
				nodes: [
					{
						target: { kind: 'metric', resourceId: 'test_metric' },
						state: { activeViewPath: ['inspect'] },
					},
				],
			},
		]);
	});

	it('renders loading state', () => {
		jest.spyOn(useInspectMetricsModule, 'useInspectMetrics').mockReturnValue({
			...baseHookReturn,
			isInspectMetricsLoading: true,
		});

		render(
			<QueryClientProvider client={queryClient}>
				<Provider store={store}>
					<TimezoneProvider>
						<Inspect {...defaultProps} />
					</TimezoneProvider>
				</Provider>
			</QueryClientProvider>,
		);

		expect(screen.getByTestId('inspect-metrics-loading')).toBeInTheDocument();
	});

	it('renders empty state', () => {
		jest.spyOn(useInspectMetricsModule, 'useInspectMetrics').mockReturnValue({
			...baseHookReturn,
			inspectMetricsTimeSeries: [],
		});

		render(
			<QueryClientProvider client={queryClient}>
				<Provider store={store}>
					<TimezoneProvider>
						<Inspect {...defaultProps} />
					</TimezoneProvider>
				</Provider>
			</QueryClientProvider>,
		);

		expect(screen.getByTestId('inspect-metrics-empty')).toBeInTheDocument();
	});

	it('renders error state', () => {
		jest.spyOn(useInspectMetricsModule, 'useInspectMetrics').mockReturnValue({
			...baseHookReturn,
			isInspectMetricsError: true,
		});

		render(
			<QueryClientProvider client={queryClient}>
				<Provider store={store}>
					<TimezoneProvider>
						<Inspect {...defaultProps} />
					</TimezoneProvider>
				</Provider>
			</QueryClientProvider>,
		);

		expect(screen.getByTestId('inspect-metrics-error')).toBeInTheDocument();
	});
});
