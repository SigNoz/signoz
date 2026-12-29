import { ReactNode } from 'react';
import { initialQueriesMap } from 'constants/queryBuilder';
import { REACT_QUERY_KEY } from 'constants/reactQueryKeys';
import { UseCopyLogLink } from 'hooks/logs/types';
import { useCopyLogLink } from 'hooks/logs/useCopyLogLink';
import { useQueryBuilder } from 'hooks/queryBuilder/useQueryBuilder';
import { GetMetricQueryRange } from 'lib/dashboard/getQueryResults';
import { act, AllTheProviders, renderHook, waitFor } from 'tests/test-utils';
import { MetricQueryRangeSuccessResponse } from 'types/api/metrics/getQueryRange';
import { Query } from 'types/api/queryBuilder/queryBuilderData';
import APIError from 'types/api/error';
import { GlobalReducer } from 'types/reducer/globalTime';

import { buildLog } from '../../__tests__/buildLog';
import { useAuditLogsQuery } from '../useAuditLogsQuery';

jest.mock('lib/dashboard/getQueryResults');
jest.mock('hooks/queryBuilder/useQueryBuilder');
jest.mock('hooks/logs/useCopyLogLink');

const PAGE_SIZE = 100;

type QueryBuilder = ReturnType<typeof useQueryBuilder>;

const stagedQuery: Query = { ...initialQueriesMap.logs, id: 'query-a' };

const GLOBAL_TIME_DEFAULTS = {
	loading: false,
	selectedTime: '15m',
	isAutoRefreshDisabled: false,
	selectedAutoRefreshInterval: '',
} satisfies Omit<GlobalReducer, 'minTime' | 'maxTime'>;

let timeRange = { minTime: 1_000, maxTime: 2_000 };
let pageRows: Record<number, number> = {};
let gate: Promise<void> | null = null;
const requests: Query[] = [];

function Wrapper({ children }: { children: ReactNode }): JSX.Element {
	return (
		<AllTheProviders
			reduxState={{ globalTime: { ...GLOBAL_TIME_DEFAULTS, ...timeRange } }}
		>
			{children}
		</AllTheProviders>
	);
}

function buildResponse(
	count: number,
	offset: number,
): MetricQueryRangeSuccessResponse {
	return {
		statusCode: 200,
		error: null,
		message: '',
		payload: {
			data: {
				resultType: '',
				newResult: {
					data: {
						resultType: '',
						result: [
							{
								queryName: 'A',
								series: null,
								list: Array.from({ length: count }, (_, i) => ({
									timestamp: '2023-11-14T22:13:20Z',
									data: buildLog({ id: `log-${offset + i}` }),
								})),
							},
						],
					},
				},
				result: [],
			},
		},
	} as MetricQueryRangeSuccessResponse;
}

function buildCopyLogLink(activeLogId: string | null): UseCopyLogLink {
	return {
		isHighlighted: false,
		isLogsExplorerPage: false,
		activeLogId,
		onLogCopy: jest.fn(),
		onClearActiveLog: jest.fn(),
	};
}

function mockQueryBuilder(builder: Partial<QueryBuilder>): void {
	jest.mocked(useQueryBuilder).mockReturnValue(builder as QueryBuilder);
}

function renderQuery(): ReturnType<
	typeof renderHook<ReturnType<typeof useAuditLogsQuery>, unknown>
> {
	return renderHook(() => useAuditLogsQuery(), {
		wrapper: Wrapper,
	});
}

function lastRequest(): Query {
	return requests[requests.length - 1];
}

function offsetOf(query: Query): number {
	return query.builder.queryData[0].offset ?? 0;
}

beforeEach(() => {
	timeRange = { minTime: 1_000, maxTime: 2_000 };
	pageRows = { 0: PAGE_SIZE, 100: 40 };
	gate = null;
	requests.length = 0;
	jest.mocked(useCopyLogLink).mockReturnValue(buildCopyLogLink(null));
	mockQueryBuilder({ stagedQuery, isEnabledQuery: true });
	jest.mocked(GetMetricQueryRange).mockImplementation(async ({ query }) => {
		requests.push(query);
		await gate;
		const offset = offsetOf(query);
		return buildResponse(pageRows[offset] ?? 0, offset);
	});
});

describe('useAuditLogsQuery', () => {
	it('requests the first page of the staged query', async () => {
		renderQuery();

		await waitFor(() => expect(requests).toHaveLength(1));
		const [queryData] = lastRequest().builder.queryData;
		expect(queryData.offset).toBe(0);
		expect(queryData.pageSize).toBe(PAGE_SIZE);
	});

	it('orders by timestamp and then id', async () => {
		renderQuery();

		await waitFor(() => expect(requests).toHaveLength(1));
		expect(lastRequest().builder.queryData[0].orderBy).toStrictEqual([
			{ columnName: 'timestamp', order: 'desc' },
			{ columnName: 'id', order: 'desc' },
		]);
	});

	it('returns the rows of the first page', async () => {
		const { result } = renderQuery();

		await waitFor(() => expect(result.current.logs).toHaveLength(PAGE_SIZE));
		expect(result.current.logs[0].id).toBe('log-0');
	});

	it('requests the next page and appends its rows at the end', async () => {
		const { result } = renderQuery();
		await waitFor(() => expect(result.current.logs).toHaveLength(PAGE_SIZE));

		act(() => result.current.onEndReached());

		await waitFor(() => expect(result.current.logs).toHaveLength(140));
		expect(offsetOf(lastRequest())).toBe(PAGE_SIZE);
		expect(result.current.logs[PAGE_SIZE].id).toBe('log-100');
	});

	it('does not request another page while the previous one is loading', async () => {
		const { result } = renderQuery();
		await waitFor(() => expect(result.current.logs).toHaveLength(PAGE_SIZE));
		let release: () => void = () => undefined;
		gate = new Promise((resolve) => {
			release = resolve;
		});

		act(() => result.current.onEndReached());
		await waitFor(() => expect(requests).toHaveLength(2));
		act(() => result.current.onEndReached());

		expect(requests).toHaveLength(2);
		release();
		await waitFor(() => expect(result.current.logs).toHaveLength(140));
	});

	it('stops requesting pages once a page comes back short', async () => {
		const { result } = renderQuery();
		await waitFor(() => expect(result.current.logs).toHaveLength(PAGE_SIZE));
		act(() => result.current.onEndReached());
		await waitFor(() => expect(result.current.logs).toHaveLength(140));

		act(() => result.current.onEndReached());

		expect(requests).toHaveLength(2);
	});

	it('does not request a page after a first page that is already short', async () => {
		pageRows = { 0: 5 };
		const { result } = renderQuery();
		await waitFor(() => expect(result.current.logs).toHaveLength(5));

		act(() => result.current.onEndReached());

		expect(requests).toHaveLength(1);
	});

	it('adds the linked log id to the filter and the request', async () => {
		jest.mocked(useCopyLogLink).mockReturnValue(buildCopyLogLink('log-42'));

		renderQuery();

		await waitFor(() => expect(requests).toHaveLength(1));
		const [queryData] = lastRequest().builder.queryData;
		expect(queryData.filter?.expression).toBe("id <= 'log-42'");
		expect(queryData.filters?.items).toStrictEqual([
			expect.objectContaining({
				key: expect.objectContaining({ key: 'id' }),
				op: '<=',
				value: 'log-42',
			}),
		]);
	});

	it('starts over from the first page when the linked log changes', async () => {
		jest.mocked(useCopyLogLink).mockReturnValue(buildCopyLogLink('log-1'));
		const { result, rerender } = renderQuery();
		await waitFor(() => expect(result.current.logs).toHaveLength(PAGE_SIZE));
		act(() => result.current.onEndReached());
		await waitFor(() => expect(result.current.logs).toHaveLength(140));
		pageRows = { 0: 5 };
		jest.mocked(useCopyLogLink).mockReturnValue(buildCopyLogLink('log-2'));

		rerender();

		await waitFor(() => expect(result.current.logs).toHaveLength(5));
		const [queryData] = lastRequest().builder.queryData;
		expect(queryData.offset).toBe(0);
		expect(queryData.filter?.expression).toBe("id <= 'log-2'");
	});

	it('starts over from the first page when the staged query changes', async () => {
		const { result, rerender } = renderQuery();
		await waitFor(() => expect(result.current.logs).toHaveLength(PAGE_SIZE));
		act(() => result.current.onEndReached());
		await waitFor(() => expect(result.current.logs).toHaveLength(140));
		pageRows = { 0: 5 };
		mockQueryBuilder({
			stagedQuery: { ...stagedQuery, id: 'query-b' },
			isEnabledQuery: true,
		});

		rerender();

		await waitFor(() => expect(result.current.logs).toHaveLength(5));
		expect(offsetOf(lastRequest())).toBe(0);
	});

	it('keeps the previous rows while a changed query loads', async () => {
		const { result, rerender } = renderQuery();
		await waitFor(() => expect(result.current.logs).toHaveLength(PAGE_SIZE));
		let release = (): void => {};
		gate = new Promise((resolve) => {
			release = resolve;
		});
		pageRows = { 0: 5 };
		mockQueryBuilder({
			stagedQuery: { ...stagedQuery, id: 'query-b' },
			isEnabledQuery: true,
		});

		rerender();

		await waitFor(() => expect(result.current.isFetching).toBe(true));
		expect(result.current.isLoading).toBe(false);
		expect(result.current.isPreviousData).toBe(true);
		expect(result.current.logs).toHaveLength(PAGE_SIZE);

		act(() => release());
		await waitFor(() => expect(result.current.logs).toHaveLength(5));
		expect(result.current.isPreviousData).toBe(false);
	});

	it.each([
		['start', { minTime: 1_500, maxTime: 2_000 }],
		['end', { minTime: 1_000, maxTime: 2_500 }],
	])(
		'starts over from the first page when the %s time changes',
		async (_, nextRange) => {
			const { result, rerender } = renderQuery();
			await waitFor(() => expect(result.current.logs).toHaveLength(PAGE_SIZE));
			act(() => result.current.onEndReached());
			await waitFor(() => expect(result.current.logs).toHaveLength(140));
			pageRows = { 0: 5 };
			timeRange = nextRange;

			rerender();

			await waitFor(() => expect(result.current.logs).toHaveLength(5));
			expect(offsetOf(lastRequest())).toBe(0);
		},
	);

	it('requests nothing while the query is not enabled', () => {
		mockQueryBuilder({ stagedQuery, isEnabledQuery: false });

		renderQuery();

		expect(requests).toHaveLength(0);
	});

	it('returns the key of the running request', async () => {
		const { result } = renderQuery();

		await waitFor(() => expect(requests).toHaveLength(1));
		expect(result.current.queryKey).toStrictEqual(
			expect.arrayContaining([REACT_QUERY_KEY.GET_AUDIT_LOGS, stagedQuery]),
		);
	});

	it('returns a failed request as an API error', async () => {
		const failure = new APIError({
			httpStatusCode: 500,
			error: {
				code: 'UPSTREAM_UNAVAILABLE',
				message: 'boom',
				url: '',
				errors: [],
			},
		});
		jest.mocked(GetMetricQueryRange).mockRejectedValue(failure);

		const { result } = renderQuery();

		await waitFor(() => expect(result.current.isError).toBe(true));
		expect(result.current.error).toBe(failure);
	});
});
