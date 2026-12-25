import { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { getTraceThread } from 'api/generated/services/tracedetail';
import { act, renderHook, waitFor } from 'tests/test-utils';

import type { ThreadSpan } from '../../types';
import { useTraceThread } from '../useTraceThread';

jest.mock('api/generated/services/tracedetail', () => ({
	getGetTraceThreadQueryKey: (...args: unknown[]): unknown[] => [
		'thread',
		...args,
	],
	getTraceThread: jest.fn(),
}));

const mockGetTraceThread = jest.mocked(getTraceThread);

type ThreadResponse = Awaited<ReturnType<typeof getTraceThread>>;

const SPANS_PER_PAGE = 3;
const LAST_PAGE = 2;

// Page n is reached with `before: c{n+1}` or `after: c{n-1}`.
function page(n: number): ThreadResponse {
	return {
		data: {
			spans: Array.from({ length: SPANS_PER_PAGE }, (_, i) => ({
				span_id: `span-${n}-${i}`,
			})),
			prevCursor: n > 0 ? `c${n}` : undefined,
			nextCursor: n < LAST_PAGE ? `c${n}` : undefined,
		},
	} as unknown as ThreadResponse;
}

function cursorPage(cursor: string, offset: number): number {
	return Number(cursor.slice(1)) + offset;
}

// The first request returns the last page unless the interested span maps to another.
function mockThread(firstPageBySpanId: Record<string, number> = {}): void {
	mockGetTraceThread.mockImplementation((_path, params) => {
		const { before, after, spanId } = params ?? {};
		if (before) {
			return Promise.resolve(page(cursorPage(before, -1)));
		}
		if (after) {
			return Promise.resolve(page(cursorPage(after, 1)));
		}
		return Promise.resolve(page(firstPageBySpanId[spanId ?? ''] ?? LAST_PAGE));
	});
}

function httpError(status: number): Error {
	return Object.assign(new Error(`HTTP ${status}`), {
		isAxiosError: true,
		response: { status },
	});
}

// Results reach the hook on a timer after the request resolves.
async function settle(request: () => Promise<unknown>): Promise<void> {
	await act(async () => {
		await request();
		await new Promise((resolve) => {
			setTimeout(resolve, 0);
		});
	});
}

function renderThread(interestedSpanId = 'span'): {
	result: { current: ReturnType<typeof useTraceThread> };
	rerender: (props: { interestedSpanId: string }) => void;
	queryClient: QueryClient;
} {
	const queryClient = new QueryClient({
		defaultOptions: { queries: { retry: false, retryDelay: 0 } },
	});
	const wrapper = ({ children }: { children: ReactNode }): JSX.Element => (
		<QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
	);
	const { result, rerender } = renderHook(
		(props: { interestedSpanId: string }) =>
			useTraceThread({ traceId: 'trace', ...props }),
		{ wrapper, initialProps: { interestedSpanId } },
	);
	return { result, rerender, queryClient };
}

const getId = (span: ThreadSpan): string => span.span_id;

describe('useTraceThread', () => {
	beforeEach(() => {
		mockGetTraceThread.mockReset();
		mockThread();
	});

	it('puts previous pages above the first page', async () => {
		const { result } = renderThread();
		await waitFor(() => expect(result.current.spans).toHaveLength(3));
		const [firstSpan] = result.current.spans;

		await settle(() => result.current.fetchPreviousPage());
		await settle(() => result.current.fetchPreviousPage());

		expect(result.current.spans).toHaveLength(9);
		expect(result.current.spans.map(getId).indexOf(firstSpan.span_id)).toBe(6);
	});

	it('puts next pages below the first page', async () => {
		mockThread({ span: 0 });
		const { result } = renderThread();
		await waitFor(() => expect(result.current.spans).toHaveLength(3));
		const [firstSpan] = result.current.spans;

		await settle(() => result.current.fetchNextPage());
		await settle(() => result.current.fetchNextPage());

		expect(result.current.spans).toHaveLength(9);
		expect(result.current.spans.map(getId).indexOf(firstSpan.span_id)).toBe(0);
	});

	it('keeps the first page in its place across a refetch', async () => {
		const { result, queryClient } = renderThread();
		await waitFor(() => expect(result.current.spans).toHaveLength(3));
		const [firstSpan] = result.current.spans;
		await settle(() => result.current.fetchPreviousPage());
		await settle(() => result.current.fetchPreviousPage());

		await settle(() => queryClient.refetchQueries());

		expect(result.current.spans).toHaveLength(9);
		expect(result.current.spans.map(getId).indexOf(firstSpan.span_id)).toBe(6);
	});

	it('sends the interested span only with the first request', async () => {
		const { result } = renderThread();
		await waitFor(() => expect(result.current.spans).toHaveLength(3));
		await settle(() => result.current.fetchPreviousPage());

		const params = mockGetTraceThread.mock.calls.map(([, query]) => query);
		expect(params).toStrictEqual([
			expect.objectContaining({ spanId: 'span', before: undefined }),
			expect.objectContaining({ spanId: undefined, before: 'c2' }),
		]);
	});

	it('starts over from the new first page when the interested span changes', async () => {
		mockThread({ other: 1 });
		const { result, rerender } = renderThread();
		await waitFor(() => expect(result.current.spans).toHaveLength(3));
		const [firstSpan] = result.current.spans;
		await settle(() => result.current.fetchPreviousPage());
		expect(result.current.spans.map(getId).indexOf(firstSpan.span_id)).toBe(3);

		rerender({ interestedSpanId: 'other' });
		await waitFor(() =>
			expect(result.current.spans[0]?.span_id).toBe('span-1-0'),
		);
		await settle(() => result.current.fetchPreviousPage());

		expect(result.current.spans).toHaveLength(6);
		expect(result.current.spans.map(getId).indexOf('span-1-0')).toBe(3);
	});

	it('does not retry a 404', async () => {
		mockGetTraceThread.mockRejectedValue(httpError(404));
		const { result } = renderThread();

		await waitFor(() => expect(result.current.isError).toBe(true));
		expect(mockGetTraceThread).toHaveBeenCalledTimes(1);
		expect(result.current.isNotFound).toBe(true);
	});

	it('retries other errors', async () => {
		mockGetTraceThread.mockRejectedValue(httpError(500));
		const { result } = renderThread();

		await waitFor(() => expect(result.current.isError).toBe(true));
		expect(mockGetTraceThread).toHaveBeenCalledTimes(4);
		expect(result.current.isNotFound).toBe(false);
	});
});
