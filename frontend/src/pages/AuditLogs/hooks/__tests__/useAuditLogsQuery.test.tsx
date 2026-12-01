import { MutableRefObject, ReactNode } from 'react';
import { QueryKey } from 'react-query';
// eslint-disable-next-line no-restricted-imports
import { Provider } from 'react-redux';
import configureStore from 'redux-mock-store';
import { act, AllTheProviders, renderHook } from 'tests/test-utils';
import { initialQueriesMap } from 'constants/queryBuilder';
import { useGetExplorerQueryRange } from 'hooks/queryBuilder/useGetExplorerQueryRange';
import { useQueryBuilder } from 'hooks/queryBuilder/useQueryBuilder';
import { useCopyLogLink } from 'hooks/logs/useCopyLogLink';
import { UseCopyLogLink } from 'hooks/logs/types';
import { Query } from 'types/api/queryBuilder/queryBuilderData';

import { buildAuditLog } from '../../__tests__/auditLogFixture';
import { useAuditLogsQuery } from '../useAuditLogsQuery';

jest.mock('hooks/queryBuilder/useGetExplorerQueryRange');
jest.mock('hooks/queryBuilder/useQueryBuilder');
jest.mock('hooks/logs/useCopyLogLink');

const PAGE_SIZE = 100;

type ExplorerQueryRangeResult = ReturnType<typeof useGetExplorerQueryRange>;

let timeRange = { minTime: 1_000, maxTime: 2_000 };

function TimeRangeWrapper({ children }: { children: ReactNode }): JSX.Element {
	return (
		<AllTheProviders>
			<Provider store={configureStore()({ globalTime: timeRange })}>
				{children}
			</Provider>
		</AllTheProviders>
	);
}

const stagedQuery: Query = { ...initialQueriesMap.logs, id: 'query-a' };

const keyRef: MutableRefObject<QueryKey | undefined> = {
	current: ['audit-key'],
};

let pageRows: Record<number, number> = {};
let isFetching = false;
const requests: (Query | null)[] = [];

const pageCache = new Map<number, unknown>();

function buildData(count: number, offset: number): unknown {
	const cached = pageCache.get(offset);
	if (cached) {
		return cached;
	}
	const data = {
		payload: {
			data: {
				newResult: {
					data: {
						result: [
							{
								list: Array.from({ length: count }, (_, i) => ({
									timestamp: '2023-11-14T22:13:20Z',
									data: buildAuditLog({ id: `log-${offset + i}` }),
								})),
							},
						],
					},
				},
			},
		},
	};
	pageCache.set(offset, data);
	return data;
}

function buildPage(count: number, offset: number): ExplorerQueryRangeResult {
	return {
		data: buildData(count, offset),
		isLoading: false,
		isFetching,
		isError: false,
		error: null,
	} as ExplorerQueryRangeResult;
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

function lastRequest(): Query | null {
	return requests[requests.length - 1];
}

beforeEach(() => {
	timeRange = { minTime: 1_000, maxTime: 2_000 };
	pageRows = { 0: PAGE_SIZE, 100: 40 };
	pageCache.clear();
	isFetching = false;
	requests.length = 0;
	jest.mocked(useCopyLogLink).mockReturnValue(buildCopyLogLink(null));
	jest.mocked(useQueryBuilder).mockReturnValue({
		stagedQuery,
	} as ReturnType<typeof useQueryBuilder>);
	jest.mocked(useGetExplorerQueryRange).mockImplementation((requestData) => {
		requests.push(requestData);
		const offset = requestData?.builder.queryData[0].offset ?? 0;
		return buildPage(pageRows[offset] ?? 0, offset);
	});
});

describe('useAuditLogsQuery', () => {
	it('requests the first page of the staged query', () => {
		renderHook(() => useAuditLogsQuery({ listAuditLogsKeyRef: keyRef }), {
			wrapper: AllTheProviders,
		});

		const [queryData] = lastRequest()?.builder.queryData ?? [];
		expect(queryData.offset).toBe(0);
		expect(queryData.pageSize).toBe(PAGE_SIZE);
	});

	it('orders by timestamp and then id', () => {
		renderHook(() => useAuditLogsQuery({ listAuditLogsKeyRef: keyRef }), {
			wrapper: AllTheProviders,
		});

		const [queryData] = lastRequest()?.builder.queryData ?? [];
		expect(queryData.orderBy).toStrictEqual([
			{ columnName: 'timestamp', order: 'desc' },
			{ columnName: 'id', order: 'desc' },
		]);
	});

	it('returns the rows of the first page', () => {
		const { result } = renderHook(
			() => useAuditLogsQuery({ listAuditLogsKeyRef: keyRef }),
			{ wrapper: AllTheProviders },
		);

		expect(result.current.logs).toHaveLength(PAGE_SIZE);
		expect(result.current.logs[0].id).toBe('log-0');
	});

	it('requests the next page and appends its rows at the end of the list', () => {
		const { result } = renderHook(
			() => useAuditLogsQuery({ listAuditLogsKeyRef: keyRef }),
			{ wrapper: AllTheProviders },
		);

		act(() => result.current.onEndReached());

		expect(lastRequest()?.builder.queryData[0].offset).toBe(PAGE_SIZE);
		expect(result.current.logs).toHaveLength(PAGE_SIZE + 40);
		expect(result.current.logs[PAGE_SIZE].id).toBe('log-100');
	});

	it('does not request another page before the previous one has finished loading', () => {
		pageRows = { 0: PAGE_SIZE, 100: PAGE_SIZE, 200: 10 };
		const { result } = renderHook(
			() => useAuditLogsQuery({ listAuditLogsKeyRef: keyRef }),
			{ wrapper: AllTheProviders },
		);
		act(() => result.current.onEndReached());

		act(() => result.current.onEndReached());

		const offsets = requests.map(
			(request) => request?.builder.queryData[0].offset,
		);
		expect(offsets).not.toContain(PAGE_SIZE * 2);
	});

	it('requests the page after that once the previous fetch has finished', () => {
		pageRows = { 0: PAGE_SIZE, 100: PAGE_SIZE, 200: 10 };
		const { result, rerender } = renderHook(
			() => useAuditLogsQuery({ listAuditLogsKeyRef: keyRef }),
			{ wrapper: AllTheProviders },
		);
		act(() => result.current.onEndReached());
		isFetching = true;
		rerender();
		isFetching = false;
		rerender();

		act(() => result.current.onEndReached());

		expect(lastRequest()?.builder.queryData[0].offset).toBe(PAGE_SIZE * 2);
	});

	it('stops requesting pages once a page comes back short', () => {
		const { result, rerender } = renderHook(
			() => useAuditLogsQuery({ listAuditLogsKeyRef: keyRef }),
			{ wrapper: AllTheProviders },
		);
		act(() => result.current.onEndReached());
		isFetching = true;
		rerender();
		isFetching = false;
		rerender();
		const requestsBefore = requests.length;

		act(() => result.current.onEndReached());

		expect(requests).toHaveLength(requestsBefore);
	});

	it('does not request a page for a first page that is already short', () => {
		pageRows = { 0: 3 };
		const { result } = renderHook(
			() => useAuditLogsQuery({ listAuditLogsKeyRef: keyRef }),
			{ wrapper: AllTheProviders },
		);

		act(() => result.current.onEndReached());

		expect(lastRequest()?.builder.queryData[0].offset).toBe(0);
		expect(result.current.logs).toHaveLength(3);
	});

	it('adds the linked log id to the filter and the request', () => {
		jest.mocked(useCopyLogLink).mockReturnValue(buildCopyLogLink('log-42'));

		renderHook(() => useAuditLogsQuery({ listAuditLogsKeyRef: keyRef }), {
			wrapper: AllTheProviders,
		});

		const [queryData] = lastRequest()?.builder.queryData ?? [];
		expect(queryData.filter?.expression).toBe("id <= 'log-42'");
		expect(queryData.filters?.items).toStrictEqual([
			expect.objectContaining({
				key: expect.objectContaining({ key: 'id' }),
				op: '<=',
				value: 'log-42',
			}),
		]);
	});

	it('starts over from the first page when the staged query changes', () => {
		const { result, rerender } = renderHook(
			() => useAuditLogsQuery({ listAuditLogsKeyRef: keyRef }),
			{ wrapper: AllTheProviders },
		);
		act(() => result.current.onEndReached());
		pageRows = { 0: 5 };
		pageCache.clear();
		jest.mocked(useQueryBuilder).mockReturnValue({
			stagedQuery: { ...stagedQuery, id: 'query-b' },
		} as ReturnType<typeof useQueryBuilder>);

		rerender();

		expect(lastRequest()?.builder.queryData[0].offset).toBe(0);
		expect(result.current.logs.map((log) => log.id)).toStrictEqual([
			'log-0',
			'log-1',
			'log-2',
			'log-3',
			'log-4',
		]);
	});
	it.each([
		['start', { minTime: 1_500, maxTime: 2_000 }],
		['end', { minTime: 1_000, maxTime: 2_500 }],
	])(
		'starts over from the first page when the %s time changes',
		(_, nextRange) => {
			const { result, rerender } = renderHook(
				() => useAuditLogsQuery({ listAuditLogsKeyRef: keyRef }),
				{ wrapper: TimeRangeWrapper },
			);
			act(() => result.current.onEndReached());
			expect(lastRequest()?.builder.queryData[0].offset).toBe(PAGE_SIZE);
			pageRows = { 0: 5 };
			pageCache.clear();
			timeRange = nextRange;

			rerender();

			expect(lastRequest()?.builder.queryData[0].offset).toBe(0);
			expect(result.current.logs).toHaveLength(5);
		},
	);
});
