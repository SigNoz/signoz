import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { server } from 'mocks-server/server';
import { rest } from 'msw';
import { renderHook, waitFor } from 'tests/test-utils';

import useGetTraceV4 from '../useGetTraceV4';
import { usePrefetchTrace } from '../usePrefetchTrace';

const onRequest = jest.fn();

function createWrapper(
	queryClient: QueryClient,
): (props: { children?: ReactNode }) => JSX.Element {
	return function Wrapper({ children }): JSX.Element {
		return (
			<QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
		);
	};
}

describe('usePrefetchTrace', () => {
	beforeEach(() => {
		onRequest.mockClear();
		server.use(
			rest.post('*/api/v4/traces/:id/waterfall', (req, res, ctx) => {
				onRequest(req.params.id);
				return res(
					ctx.json({ status: 'success', data: { spans: [], totalSpansCount: 7 } }),
				);
			}),
		);
	});

	it('opens the trace page on the prefetched trace without a second request', async () => {
		const queryClient = new QueryClient();
		const { result, rerender } = renderHook(
			({ traceId }: { traceId: string; children?: ReactNode }) => ({
				prefetch: usePrefetchTrace(),
				trace: useGetTraceV4({
					traceId,
					selectedSpanId: 'span-1',
					uncollapsedSpans: [],
					isSelectedSpanIDUnCollapsed: true,
				}),
			}),
			{ initialProps: { traceId: '' }, wrapper: createWrapper(queryClient) },
		);

		result.current.prefetch('trace-1', 'span-1');
		await waitFor(() => expect(queryClient.isFetching()).toBe(0));
		rerender({ traceId: 'trace-1' });

		expect(result.current.trace.isSuccess).toBe(true);
		expect(result.current.trace.isFetching).toBe(false);
		expect(onRequest.mock.calls).toStrictEqual([['trace-1']]);
	});

	it('requests nothing for a row without a trace id', () => {
		const queryClient = new QueryClient();
		const { result } = renderHook(() => usePrefetchTrace(), {
			wrapper: createWrapper(queryClient),
		});

		result.current('', 'span-1');

		expect(queryClient.isFetching()).toBe(0);
	});
});
