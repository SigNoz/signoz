import { ReactNode } from 'react';
import { initialQueriesMap } from 'constants/queryBuilder';
import { QueryBuilderContextType } from 'types/common/queryBuilder';
import { server } from 'mocks-server/server';
import { rest } from 'msw';
import { AllTheProviders, renderHook, waitFor } from 'tests/test-utils';
import { Query } from 'types/api/queryBuilder/queryBuilderData';

import { useListViewInfiniteQuery } from '../useListViewInfiniteQuery';
import { listResponse, listRows, QUERY_RANGE_URL } from './testUtils';

// globalTime starts with loading:true; the hook only reads its window.
jest.mock('react-redux', () => {
	const actual = jest.requireActual('react-redux');
	return {
		...actual,
		useSelector: (selector: (state: unknown) => unknown): unknown => {
			const result = actual.useSelector(selector);
			if (result && typeof result === 'object' && 'loading' in result) {
				return { ...result, loading: false };
			}
			return result;
		},
	};
});

type HarnessProps = { query: Query; enabled: boolean };

const renderListQuery = (initialProps: HarnessProps) => {
	const overrides: Partial<QueryBuilderContextType> = {
		stagedQuery: initialProps.query,
	};
	const view = renderHook(
		({ query, enabled }: HarnessProps) =>
			useListViewInfiniteQuery({
				query,
				queryKey: ['list-view', query.id],
				enabled,
			}),
		{
			initialProps,
			wrapper: function Wrapper({ children }: { children: ReactNode }) {
				return (
					<AllTheProviders queryBuilderOverrides={overrides}>
						{children}
					</AllTheProviders>
				);
			},
		},
	);
	const runQuery = (query: Query): void => {
		overrides.stagedQuery = query;
		view.rerender({ query, enabled: true });
	};
	return { ...view, runQuery };
};

describe('useListViewInfiniteQuery', () => {
	beforeEach(() => {
		server.use(
			rest.post(QUERY_RANGE_URL, (_req, res, ctx) =>
				res(ctx.delay(30), ctx.status(200), ctx.json(listResponse(listRows))),
			),
		);
	});

	it('has no first page while disabled', () => {
		const { result } = renderListQuery({
			query: initialQueriesMap.traces,
			enabled: false,
		});

		expect(result.current.isFirstPageLoading).toBe(true);
	});

	it('has its first page once the list loads', async () => {
		const { result } = renderListQuery({
			query: initialQueriesMap.traces,
			enabled: true,
		});

		await waitFor(() => expect(result.current.isFirstPageLoading).toBe(false));
		expect(result.current.rows).toHaveLength(listRows.length);
	});

	it('waits for the first page again when a new query runs', async () => {
		const { result, runQuery } = renderListQuery({
			query: initialQueriesMap.traces,
			enabled: true,
		});
		await waitFor(() => expect(result.current.isFirstPageLoading).toBe(false));

		runQuery({ ...initialQueriesMap.traces, id: 'next-query' });

		expect(result.current.isFirstPageLoading).toBe(true);
		expect(result.current.rows).toStrictEqual([]);
		await waitFor(() => expect(result.current.isFirstPageLoading).toBe(false));
	});
});
