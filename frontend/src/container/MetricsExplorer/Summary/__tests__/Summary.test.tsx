import { KnownAssistantSurfaceDTO } from '@signozhq/noz-client';
import * as metricsHooks from 'api/generated/services/metrics';
import { initialQueriesMap } from 'constants/queryBuilder';
import ROUTES from 'constants/routes';
import { snapshotAssistantContext } from 'container/AIAssistant/pageContext/store/usePageContextStore';
import * as useQueryBuilderHooks from 'hooks/queryBuilder/useQueryBuilder';
import { render, screen, waitFor } from 'tests/test-utils';
import { DataSource, QueryBuilderContextType } from 'types/common/queryBuilder';

import Summary from '../Summary';

jest.mock('d3-hierarchy', () => ({
	stratify: jest.fn().mockReturnValue({
		id: jest.fn().mockReturnValue({
			parentId: jest.fn().mockReturnValue(
				jest.fn().mockReturnValue({
					sum: jest.fn().mockReturnValue({
						descendants: jest.fn().mockReturnValue([]),
						eachBefore: jest.fn().mockReturnValue([]),
					}),
				}),
			),
		}),
	}),
	treemap: jest.fn().mockReturnValue({
		tile: jest.fn().mockReturnValue({
			size: jest.fn().mockReturnValue({
				round: jest.fn().mockReturnValue(
					jest.fn().mockReturnValue({
						descendants: jest.fn().mockReturnValue([]),
					}),
				),
			}),
		}),
	}),
	treemapBinary: jest.fn(),
}));
jest.mock('react-use', () => ({
	useWindowSize: jest.fn().mockReturnValue({ width: 1000, height: 1000 }),
}));
jest.mock('hooks/queryBuilder/useShareBuilderUrl', () => ({
	useShareBuilderUrl: jest.fn(),
}));

// so filter expression assertions easy
jest.mock('../MetricsSearch', () => {
	return function MockMetricsSearch(props: {
		currentQueryFilterExpression: string;
	}): JSX.Element {
		return (
			<div data-testid="metrics-search-expression">
				{props.currentQueryFilterExpression}
			</div>
		);
	};
});

const mockGetMetricsStats = jest.fn();
const mockGetMetricsTreemap = jest.fn();

const mockUseQueryBuilderData = {
	handleRunQuery: jest.fn(),
	stagedQuery: initialQueriesMap[DataSource.METRICS],
	updateAllQueriesOperators: jest.fn(),
	currentQuery: initialQueriesMap[DataSource.METRICS],
	resetQuery: jest.fn(),
	redirectWithQueryBuilderData: jest.fn(),
	handleSetQueryData: jest.fn(),
	handleSetFormulaData: jest.fn(),
	handleSetQueryItemData: jest.fn(),
	handleSetConfig: jest.fn(),
	removeQueryBuilderEntityByIndex: jest.fn(),
	removeQueryTypeItemByIndex: jest.fn(),
	isDefaultQuery: jest.fn(),
};

const useGetMetricsStatsSpy = jest.spyOn(metricsHooks, 'useGetMetricsStats');
const useGetMetricsTreemapSpy = jest.spyOn(
	metricsHooks,
	'useGetMetricsTreemap',
);
const useQueryBuilderSpy = jest.spyOn(useQueryBuilderHooks, 'useQueryBuilder');

describe('Summary', () => {
	beforeEach(() => {
		jest.clearAllMocks();

		useGetMetricsStatsSpy.mockReturnValue({
			data: null,
			mutate: mockGetMetricsStats,
			isLoading: true,
			isError: false,
			error: null,
			isIdle: true,
			isSuccess: false,
			reset: jest.fn(),
			status: 'idle',
		} as any);

		useGetMetricsTreemapSpy.mockReturnValue({
			data: null,
			mutate: mockGetMetricsTreemap,
			isLoading: true,
			isError: false,
			error: null,
			isIdle: true,
			isSuccess: false,
			reset: jest.fn(),
			status: 'idle',
		} as any);

		useQueryBuilderSpy.mockReturnValue({
			...mockUseQueryBuilderData,
		} as Partial<QueryBuilderContextType> as QueryBuilderContextType);
	});

	it('does not carry filter expression from a previous page', async () => {
		const staleFilterExpression = "service.name = 'redis'";

		// prev filter from logs explorer
		const staleQuery = {
			...initialQueriesMap[DataSource.METRICS],
			builder: {
				...initialQueriesMap[DataSource.METRICS].builder,
				queryData: [
					{
						...initialQueriesMap[DataSource.METRICS].builder.queryData[0],
						filter: { expression: staleFilterExpression },
					},
				],
			},
		};

		// stagedQuery has stale filter (before QueryBuilder resets it)
		useQueryBuilderSpy.mockReturnValue({
			...mockUseQueryBuilderData,
			stagedQuery: staleQuery,
			currentQuery: staleQuery,
		} as Partial<QueryBuilderContextType> as QueryBuilderContextType);

		const { rerender } = render(<Summary />, undefined, {
			initialRoute: ROUTES.METRICS_EXPLORER_BASE,
		});

		expect(screen.getByTestId('metrics-search-expression')).toHaveTextContent(
			staleFilterExpression,
		);

		// QB route change effect resets stagedQuery to null
		useQueryBuilderSpy.mockReturnValue({
			...mockUseQueryBuilderData,
			stagedQuery: null,
			currentQuery: initialQueriesMap[DataSource.METRICS],
		} as Partial<QueryBuilderContextType> as QueryBuilderContextType);

		rerender(<Summary />);

		await waitFor(() => {
			expect(
				screen.getByTestId('metrics-search-expression'),
			).toBeEmptyDOMElement();
		});
	});

	it('adds the metric table and treemap to the assistant page as the screen shows them', () => {
		render(<Summary />, undefined, {
			initialRoute: ROUTES.METRICS_EXPLORER_BASE,
		});

		expect(
			snapshotAssistantContext({
				surface: KnownAssistantSurfaceDTO.metricsummary,
				activeViewPath: [],
			})?.state?.dataViews,
		).toStrictEqual([
			{
				key: 'metric_list',
				shape: 'table',
				signal: 'metrics',
				sort: [{ field: { name: 'samples' }, direction: 'desc' }],
				pagination: { page: 1, pageSize: 10 },
			},
			{
				key: 'metric_proportion',
				shape: 'treemap',
				signal: 'metrics',
				settings: [{ name: 'size_by', value: 'samples' }],
			},
		]);
	});

	it('persists inspect modal open state across page refresh', () => {
		render(<Summary />, undefined, {
			initialRoute: `${ROUTES.METRICS_EXPLORER_BASE}?isInspectModalOpen=true&selectedMetricName=test-metric`,
		});

		expect(screen.queryByText('Proportion View')).not.toBeInTheDocument();
	});

	it('persists metric details modal state across page refresh', () => {
		render(<Summary />, undefined, {
			initialRoute: `${ROUTES.METRICS_EXPLORER_BASE}?isMetricDetailsOpen=true&selectedMetricName=test-metric`,
		});

		expect(screen.queryByText('Proportion View')).not.toBeInTheDocument();
	});
});
