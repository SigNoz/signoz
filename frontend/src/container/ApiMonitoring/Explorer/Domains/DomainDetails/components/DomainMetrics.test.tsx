import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from 'tests/test-utils';
import { TraceAggregation } from 'api/v5/v5';
import { GetMetricQueryRange } from 'lib/dashboard/getQueryResults';
import { MetricQueryRangeSuccessResponse } from 'types/api/metrics/getQueryRange';
import { IBuilderQuery } from 'types/api/queryBuilder/queryBuilderData';

import { SPAN_ATTRIBUTES } from '../constants';
import DomainMetrics from './DomainMetrics';

// Mock the API call
jest.mock('lib/dashboard/getQueryResults', () => ({
	GetMetricQueryRange: jest.fn(),
}));

const mockGetMetricQueryRange = jest.mocked(GetMetricQueryRange);

const buildResponse = (
	rows: { data: Record<string, string> }[],
): MetricQueryRangeSuccessResponse => ({
	statusCode: 200,
	message: 'success',
	error: null,
	payload: {
		data: {
			resultType: '',
			newResult: { data: { result: [], resultType: '' } },
			result: [
				{ queryName: 'A', metric: {}, values: [], table: { rows, columns: [] } },
			],
		},
	},
});

const findQuery = (queryData: IBuilderQuery[], name: string): IBuilderQuery => {
	const query = queryData.find((q) => q.queryName === name);
	if (!query) {
		throw new Error(`Query ${name} missing from the payload`);
	}
	return query;
};

// Mock ErrorState component
jest.mock('./ErrorState', () => ({
	__esModule: true,
	default: jest.fn(({ refetch }) => (
		<div data-testid="error-state">
			<button type="button" onClick={refetch} data-testid="retry-button">
				Retry
			</button>
		</div>
	)),
}));

describe('DomainMetrics - V5 Query Payload Tests', () => {
	let queryClient: QueryClient;

	const mockProps = {
		domainName: '0.0.0.0',
		timeRange: {
			startTime: 1758259531000,
			endTime: 1758261331000,
		},
		domainListFilterExpression: '',
	};

	const mockSuccessResponse = buildResponse([
		{
			data: {
				A: '150',
				B: '125000000',
				D: '2021-01-01T23:00:00Z',
				F1: '5.5',
			},
		},
	]);

	beforeEach(() => {
		queryClient = new QueryClient({
			defaultOptions: {
				queries: {
					retry: false,
					cacheTime: 0,
				},
			},
		});
		jest.clearAllMocks();
	});

	afterEach(() => {
		queryClient.clear();
	});

	const renderComponent = (props = mockProps): ReturnType<typeof render> =>
		render(
			<QueryClientProvider client={queryClient}>
				<DomainMetrics {...props} />
			</QueryClientProvider>,
		);

	describe('1. V5 Query Payload with Filters', () => {
		it('sends correct V5 payload structure with domain name filters', async () => {
			mockGetMetricQueryRange.mockResolvedValue(mockSuccessResponse);

			renderComponent();

			await waitFor(() => {
				expect(GetMetricQueryRange).toHaveBeenCalledTimes(1);
			});

			const [payload] = mockGetMetricQueryRange.mock.calls[0];

			// Verify time range
			expect(payload.start).toBe(1758259531000);
			expect(payload.end).toBe(1758261331000);

			// Verify V3 payload structure (getDomainMetricsQueryPayload returns V3 format)
			expect(payload.query).toBeDefined();
			expect(payload.query.builder).toBeDefined();
			expect(payload.query.builder.queryData).toBeDefined();

			const queryData = payload.query.builder.queryData;

			// Verify Query A - count with URL filter
			const queryA = findQuery(queryData, 'A');
			expect(queryA.dataSource).toBe('traces');
			expect(queryA.aggregations?.[0]).toBeDefined();
			expect((queryA.aggregations?.[0] as TraceAggregation)?.expression).toBe(
				'count()',
			);
			// Verify exact domain filter expression structure
			expect(queryA.filter?.expression).toContain("http_host = '0.0.0.0'");
			expect(queryA.filter?.expression).toContain(
				`${SPAN_ATTRIBUTES.HTTP_URL} EXISTS`,
			);

			// Verify Query B - p99 latency
			const queryB = findQuery(queryData, 'B');
			expect(queryB.aggregateOperator).toBe('p99');
			expect(queryB.aggregations?.[0]).toBeDefined();
			expect((queryB.aggregations?.[0] as TraceAggregation)?.expression).toBe(
				'p99(duration_nano)',
			);
			// Verify exact domain filter expression structure
			expect(queryB.filter?.expression).toContain("http_host = '0.0.0.0'");

			// Verify Query C - error count (disabled)
			const queryC = findQuery(queryData, 'C');
			expect(queryC.disabled).toBe(true);
			expect(queryC.filter?.expression).toContain("http_host = '0.0.0.0'");
			expect(queryC.aggregations?.[0]).toBeDefined();
			expect((queryC.aggregations?.[0] as TraceAggregation)?.expression).toBe(
				'count()',
			);

			expect(queryC.filter?.expression).toContain('has_error = true');

			// Verify Query D - max timestamp
			const queryD = findQuery(queryData, 'D');
			expect(queryD.aggregateOperator).toBe('max');
			expect(queryD.aggregations?.[0]).toBeDefined();
			expect((queryD.aggregations?.[0] as TraceAggregation)?.expression).toBe(
				'max(timestamp)',
			);
			// Verify exact domain filter expression structure
			expect(queryD.filter?.expression).toContain("http_host = '0.0.0.0'");

			// Verify Formula F1 - error rate calculation
			const formulas = payload.query.builder.queryFormulas;
			expect(formulas).toBeDefined();
			expect(formulas.length).toBeGreaterThan(0);
			const formulaF1 = formulas.find((f) => f.queryName === 'F1');
			expect(formulaF1).toBeDefined();
			expect(formulaF1?.expression).toBe('(C/A)*100');
		});

		it('includes custom filters in filter expressions', async () => {
			mockGetMetricQueryRange.mockResolvedValue(mockSuccessResponse);

			const customFilterExpression =
				"service.name = 'my-service' AND deployment.environment = 'production'";

			renderComponent({
				...mockProps,
				domainListFilterExpression: customFilterExpression,
			});

			await waitFor(() => {
				expect(GetMetricQueryRange).toHaveBeenCalled();
			});

			const [payload] = mockGetMetricQueryRange.mock.calls[0];
			const queryData = payload.query.builder.queryData;

			// Verify all queries include the custom filters
			const expressions = queryData.map((query) => query.filter?.expression);
			expect(expressions).toHaveLength(4);
			expressions.forEach((expression) => {
				expect(expression).toContain(customFilterExpression);
			});
		});
	});

	describe('2. Data Display State', () => {
		it('displays metrics when data is successfully loaded', async () => {
			mockGetMetricQueryRange.mockResolvedValue(mockSuccessResponse);

			renderComponent();

			// Wait for skeletons to disappear
			await screen.findByText('150');

			// Verify all metric labels are displayed
			expect(screen.getByText('EXTERNAL API')).toBeInTheDocument();
			expect(screen.getByText('AVERAGE LATENCY')).toBeInTheDocument();
			expect(screen.getByText('ERROR %')).toBeInTheDocument();
			expect(screen.getByText('LAST USED')).toBeInTheDocument();

			// Verify metric values are displayed
			expect(screen.getByText('150')).toBeInTheDocument();
			expect(screen.getByText('0.125s')).toBeInTheDocument();
		});
	});

	describe('3. Empty/Missing Data State', () => {
		it('displays "-" for missing data values', async () => {
			const emptyResponse = buildResponse([]);

			mockGetMetricQueryRange.mockResolvedValue(emptyResponse);

			renderComponent();

			// When no data, all values should show "-"
			const dashValues = await screen.findAllByText('-');
			expect(dashValues.length).toBeGreaterThan(0);
		});
	});

	describe('4. Error State', () => {
		it('displays error state when API call fails', async () => {
			mockGetMetricQueryRange.mockRejectedValue(new Error('API Error'));

			renderComponent();

			await waitFor(() => {
				expect(screen.getByTestId('error-state')).toBeInTheDocument();
			});

			expect(screen.getByTestId('retry-button')).toBeInTheDocument();
		});

		it('retries API call when retry button is clicked', async () => {
			let callCount = 0;
			mockGetMetricQueryRange.mockImplementation(() => {
				callCount += 1;
				if (callCount === 1) {
					return Promise.reject(new Error('API Error'));
				}
				return Promise.resolve(mockSuccessResponse);
			});

			renderComponent();

			// Wait for error state
			await waitFor(() => {
				expect(screen.getByTestId('error-state')).toBeInTheDocument();
			});

			// Click retry
			const retryButton = screen.getByTestId('retry-button');
			retryButton.click();

			// Wait for successful load
			await waitFor(() => {
				expect(screen.getByText('150')).toBeInTheDocument();
			});

			expect(callCount).toBe(2);
		});
	});
});
