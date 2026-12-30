import React from 'react';
import { safeNavigateMock } from '__tests__/safeNavigateMock';
import { QueryClient, QueryClientProvider } from 'react-query';
// eslint-disable-next-line no-restricted-imports
import { Provider } from 'react-redux';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { initialQueriesMap } from 'constants/queryBuilder';
import { deserialize } from 'lib/compositeQuery/serializer';
import { NuqsTestingAdapter, UrlUpdateEvent } from 'nuqs/adapters/testing';
import { AppProvider } from 'providers/App/App';
import { QueryBuilderProvider } from 'providers/QueryBuilder';
import TimezoneProvider from 'providers/Timezone';
import store from 'store';
import { TestRouter } from 'tests/router';
import { userEvent } from 'tests/test-utils';
import { IBuilderQuery } from 'types/api/queryBuilder/queryBuilderData';
import { DataSource } from 'types/common/queryBuilder';
import { readUrl } from 'lib/urlParams/url';

import { K8sCategories } from '../constants';
import InfraMonitoringK8s from '../InfraMonitoringK8s';

// Quick filters fire their own field APIs and are irrelevant to pagination.
jest.mock('components/QuickFilters/QuickFilters', () => ({
	__esModule: true,
	default: (): JSX.Element => <div data-testid="quick-filters" />,
}));

// The list owns its own page recovery; stubbing it keeps the page param under the
// sole control of the category handler being tested here.
jest.mock('../Base/K8sDynamicList', () => ({
	__esModule: true,
	K8sDynamicList: (): JSX.Element => <div data-testid="k8s-dynamic-list" />,
	default: (): JSX.Element => <div data-testid="k8s-dynamic-list" />,
}));

// Analytics only; jsdom lacks the Performance navigation entries it reads.
jest.mock('lib/navigation', () => ({
	getNavigationReferrer: (): string => 'direct',
}));

function buildCompositeQueryParam(expression: string): string {
	const defaultQuery = initialQueriesMap[DataSource.METRICS];

	return encodeURIComponent(
		JSON.stringify({
			...defaultQuery,
			builder: {
				...defaultQuery.builder,
				queryData: defaultQuery.builder.queryData.map((query) => ({
					...query,
					filter: { expression },
				})),
			},
		}),
	);
}

function getNavigatedQueryData(): IBuilderQuery {
	const [to] = safeNavigateMock.mock.calls.at(-1) ?? [];
	const url = typeof to === 'string' ? to : (to?.search ?? '');
	const query = deserialize(readUrl(new URL(url, 'http://localhost')));
	if (!query?.builder) {
		throw new Error(`no query in ${url}`);
	}

	return query.builder.queryData[0];
}

function renderPage(
	queryParams: Record<string, string>,
	onUrlUpdate: jest.Mock<void, [UrlUpdateEvent]>,
	initialUrl = '/',
): void {
	const queryClient = new QueryClient({
		defaultOptions: { queries: { retry: false } },
	});

	render(
		<TestRouter initialRoute={initialUrl}>
			<TimezoneProvider>
				<QueryClientProvider client={queryClient}>
					<AppProvider>
						<Provider store={store}>
							<NuqsTestingAdapter searchParams={queryParams} onUrlUpdate={onUrlUpdate}>
								<QueryBuilderProvider>
									<InfraMonitoringK8s />
								</QueryBuilderProvider>
							</NuqsTestingAdapter>
						</Provider>
					</AppProvider>
				</QueryClientProvider>
			</TimezoneProvider>
		</TestRouter>,
	);
}

describe('InfraMonitoringK8s', () => {
	describe('when the category changes with a list filter applied', () => {
		beforeEach(async () => {
			renderPage(
				{ category: K8sCategories.NODES },
				jest.fn(),
				`/?compositeQuery=${buildCompositeQueryParam(
					"k8s.node.condition_ready = true AND k8s.node.name in ['node-1', 'node-2']",
				)}`,
			);

			await screen.findByTestId(`category-${K8sCategories.PODS}`);
		});

		it('should keep the clauses the new category can filter by', async () => {
			await userEvent.click(screen.getByTestId(`category-${K8sCategories.PODS}`));

			await waitFor(() => {
				expect(safeNavigateMock).toHaveBeenCalled();
			});

			const queryData = getNavigatedQueryData();

			expect(queryData.filter?.expression).toBe(
				"k8s.node.name in ['node-1', 'node-2']",
			);
			expect(queryData.filters?.items).toHaveLength(1);
			expect(queryData.filters?.items[0]).toMatchObject({
				key: { key: 'k8s.node.name' },
				op: 'in',
				value: ['node-1', 'node-2'],
			});
		});
	});

	describe('when the category changes with a status filter applied', () => {
		const onUrlUpdateMock = jest.fn<void, [UrlUpdateEvent]>();

		beforeEach(async () => {
			onUrlUpdateMock.mockClear();

			renderPage(
				{
					category: K8sCategories.CLUSTERS,
					podStatus: 'crashloopbackoff',
					nodeReadiness: 'not_ready',
				},
				onUrlUpdateMock,
			);

			await screen.findByTestId(`category-${K8sCategories.CONTAINERS}`);
		});

		it('should drop the status filters the new category cannot apply', async () => {
			fireEvent.click(screen.getByTestId(`category-${K8sCategories.CONTAINERS}`));

			// Containers filter on their own statuses, so a pod status carried over from
			// clusters would sit in the toolbar looking applied while matching nothing.
			await waitFor(() => {
				const categorySwitch = onUrlUpdateMock.mock.calls.find(
					(call) =>
						call[0].searchParams.get('category') === K8sCategories.CONTAINERS,
				);

				expect(categorySwitch).toBeDefined();
				expect(categorySwitch?.[0].searchParams.get('podStatus')).toBeNull();
				expect(categorySwitch?.[0].searchParams.get('nodeReadiness')).toBeNull();
			});
		});
	});

	describe('when the category changes from a page other than the first', () => {
		const onUrlUpdateMock = jest.fn<void, [UrlUpdateEvent]>();

		beforeEach(async () => {
			onUrlUpdateMock.mockClear();

			renderPage(
				{ category: K8sCategories.PODS, page: '3', pageSize: '10' },
				onUrlUpdateMock,
			);

			await screen.findByTestId(`category-${K8sCategories.NODES}`);
		});

		it('should drop the page so the new category starts at the first one', async () => {
			fireEvent.click(screen.getByTestId(`category-${K8sCategories.NODES}`));

			// Page 3 of pods says nothing about nodes — keeping it asks the new entity
			// for an offset it may not have. The param is cleared rather than set to 1,
			// since an absent page already means the first one.
			await waitFor(() => {
				const categorySwitch = onUrlUpdateMock.mock.calls.find(
					(call) => call[0].searchParams.get('category') === K8sCategories.NODES,
				);

				expect(categorySwitch).toBeDefined();
				expect(categorySwitch?.[0].searchParams.get('page')).toBeNull();
			});
		});

		it('should keep the page size, which is not category specific', async () => {
			fireEvent.click(screen.getByTestId(`category-${K8sCategories.NODES}`));

			await waitFor(() => {
				const categorySwitch = onUrlUpdateMock.mock.calls.find(
					(call) => call[0].searchParams.get('category') === K8sCategories.NODES,
				);

				expect(categorySwitch?.[0].searchParams.get('pageSize')).toBe('10');
			});
		});

		it('should leave the page alone when the same category is clicked again', async () => {
			fireEvent.click(screen.getByTestId(`category-${K8sCategories.PODS}`));

			await waitFor(() => {
				expect(screen.getByTestId('k8s-dynamic-list')).toBeInTheDocument();
			});

			const droppedPage = onUrlUpdateMock.mock.calls.some(
				(call) => !call[0].searchParams.has('page'),
			);

			expect(droppedPage).toBe(false);
		});
	});
});
