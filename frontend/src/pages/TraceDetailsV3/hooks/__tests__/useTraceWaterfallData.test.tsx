import { ReactNode } from 'react';
import type {
	GetWaterfallV4200,
	SpantypesPostableWaterfallDTO,
	SpantypesWaterfallSpanDTO,
} from 'api/generated/services/sigNoz.schemas';
import { getGetTraceSummaryQueryKey } from 'api/generated/services/tracedetail';
import { REACT_QUERY_KEY } from 'constants/reactQueryKeys';
import { rest, server } from 'mocks-server/server';
import { traceSummary } from 'tests/fixtures/traceSummary';
import { waterfallSpan } from 'tests/fixtures/waterfallSpans';
import {
	act,
	AllTheProviders,
	queryClient,
	renderHook,
	waitFor,
} from 'tests/test-utils';

import { useSelectedSpanId } from '../useSelectedSpanId';
import { useTraceWaterfallData } from '../useTraceWaterfallData';

const span = (
	spanId: string,
	parentSpanId: string,
	level: number,
	traceId = 't1',
): SpantypesWaterfallSpanDTO =>
	waterfallSpan({
		span_id: spanId,
		parent_span_id: parentSpanId,
		trace_id: traceId,
		level,
		has_children: level < 2,
		time_unix: 1_700_000_000_000 + level,
	});

const SPANS = [
	span('root', '', 0),
	span('child', 'root', 1),
	span('leaf', 'child', 2),
];

const serveWaterfall = (
	totalSpansCount: number,
): SpantypesPostableWaterfallDTO[] => {
	const requests: SpantypesPostableWaterfallDTO[] = [];
	server.use(
		rest.post('*/api/v4/traces/:traceId/waterfall', async (req, res, ctx) => {
			requests.push(await req.json());
			const body: GetWaterfallV4200 = {
				status: 'success',
				data: {
					spans: SPANS,
					totalSpansCount,
					uncollapsedSpans: [],
					startTimestampMillis: 0,
					endTimestampMillis: 1,
				},
			};
			return res(ctx.status(200), ctx.json(body));
		}),
	);
	return requests;
};

const renderWaterfallData = (
	spanId: string,
	enabled = true,
	isCacheEnabled = true,
	givenSpanId?: string,
) =>
	renderHook(
		({ traceId }: { traceId: string }) => {
			const [urlSpanId, setSpanId] = useSelectedSpanId();
			return {
				data: useTraceWaterfallData(traceId, {
					enabled,
					isCacheEnabled,
					spanId: givenSpanId,
				}),
				urlSpanId,
				setSpanId,
			};
		},
		{
			initialProps: { traceId: 't1' },
			wrapper: function Wrapper({ children }: { children: ReactNode }) {
				return (
					<AllTheProviders initialRoute={`/trace/t1?spanId=${spanId}`}>
						{children}
					</AllTheProviders>
				);
			},
		},
	);

const MINUTE_MS = 60 * 1000;

const backdateWaterfalls = (fetchedAt: number): void =>
	queryClient
		.getQueryCache()
		.findAll({ queryKey: [REACT_QUERY_KEY.GET_TRACE_V4_WATERFALL, 't1'] })
		.forEach(({ queryKey, state }) =>
			queryClient.setQueryData(queryKey, state.data, { updatedAt: fetchedAt }),
		);

const seedSummary = (
	hasMissingSpans: boolean,
	endTimestampMillis = 0,
): void => {
	queryClient.setQueryData(
		getGetTraceSummaryQueryKey({ traceID: 't1' }),
		traceSummary({
			hasMissingSpans,
			endTimestampMillis,
			totalSpansCount: SPANS.length,
		}),
	);
};

describe('useTraceWaterfallData', () => {
	it('selects a span from the url without refetching once every span is loaded', async () => {
		const requests = serveWaterfall(SPANS.length);
		const { result } = renderWaterfallData('root');
		await waitFor(() =>
			expect(result.current.data.selectedSpan?.span_id).toBe('root'),
		);

		act(() => result.current.setSpanId('leaf'));

		await waitFor(() =>
			expect(result.current.data.selectedSpan?.span_id).toBe('leaf'),
		);
		expect(result.current.data.isFullDataLoaded).toBe(true);
		expect(requests).toHaveLength(1);
	});

	it('selects a span inside the loaded window without refetching', async () => {
		const requests = serveWaterfall(100);
		const { result } = renderWaterfallData('root');
		await waitFor(() =>
			expect(result.current.data.selectedSpan?.span_id).toBe('root'),
		);

		act(() => result.current.setSpanId('child'));

		await waitFor(() =>
			expect(result.current.data.selectedSpan?.span_id).toBe('child'),
		);
		expect(result.current.data.isFullDataLoaded).toBe(false);
		expect(requests).toHaveLength(1);
	});

	it('refetches the window around a span outside it', async () => {
		const requests = serveWaterfall(100);
		const { result } = renderWaterfallData('root');
		await waitFor(() => expect(requests).toHaveLength(1));

		act(() => result.current.setSpanId('far'));

		await waitFor(() => expect(requests).toHaveLength(2));
		expect(requests[1]).toStrictEqual({
			selectedSpanId: 'far',
			uncollapsedSpans: ['far'],
		});
	});

	it('waits for a deep-linked span instead of selecting the root', async () => {
		const requests = serveWaterfall(100);
		const { result } = renderWaterfallData('far');
		await waitFor(() => expect(result.current.data.allSpans).toHaveLength(3));

		expect(requests[0].selectedSpanId).toBe('far');
		expect(result.current.data.selectedSpan).toBeUndefined();
	});

	it('returns the cached trace while disabled', async () => {
		const requests = serveWaterfall(SPANS.length);
		const first = renderWaterfallData('root');
		await waitFor(() =>
			expect(first.result.current.data.isFullDataLoaded).toBe(true),
		);
		first.unmount();

		const { result } = renderWaterfallData('root', false);

		expect(result.current.data.allSpans).toHaveLength(SPANS.length);
		expect(requests).toHaveLength(1);
	});

	it('sends no request while disabled', async () => {
		const requests = serveWaterfall(SPANS.length);
		const { result } = renderWaterfallData('root', false);

		await waitFor(() =>
			expect(result.current.data.isFetchingTraceData).toBe(false),
		);
		expect(requests).toHaveLength(0);
	});

	it('starts the next trace from scratch while it loads', async () => {
		const requests: SpantypesPostableWaterfallDTO[] = [];
		server.use(
			rest.post('*/api/v4/traces/:traceId/waterfall', async (req, res, ctx) => {
				requests.push(await req.json());
				const traceId = String(req.params.traceId);
				const body: GetWaterfallV4200 = {
					status: 'success',
					data: {
						spans: [span(`${traceId}-root`, '', 0, traceId)],
						totalSpansCount: 1,
						uncollapsedSpans: [],
						startTimestampMillis: 0,
						endTimestampMillis: 1,
					},
				};
				return res(ctx.status(200), ctx.json(body));
			}),
		);
		const { result, rerender } = renderWaterfallData('t1-root');
		await waitFor(() => expect(result.current.data.isFullDataLoaded).toBe(true));

		act(() => result.current.setSpanId('t2-root'));
		rerender({ traceId: 't2' });

		expect(result.current.data.allSpans).toStrictEqual([]);
		await waitFor(() =>
			expect(result.current.data.selectedSpan?.span_id).toBe('t2-root'),
		);
		expect(requests[1].selectedSpanId).toBe('t2-root');
	});

	it('mounts on a complete trace cached under another span without a request', async () => {
		const requests = serveWaterfall(SPANS.length);
		seedSummary(false);
		const first = renderWaterfallData('root');
		await waitFor(() =>
			expect(first.result.current.data.isFullDataLoaded).toBe(true),
		);
		first.unmount();

		const { result } = renderWaterfallData('leaf');

		await waitFor(() =>
			expect(result.current.data.selectedSpan?.span_id).toBe('leaf'),
		);
		expect(result.current.data.isFetchingTraceData).toBe(false);
		expect(requests).toHaveLength(1);
	});

	it('refetches a windowed trace reopened on another span', async () => {
		const requests = serveWaterfall(100);
		seedSummary(false);
		const first = renderWaterfallData('root');
		await waitFor(() => expect(requests).toHaveLength(1));
		first.unmount();

		renderWaterfallData('leaf');

		await waitFor(() => expect(requests).toHaveLength(2));
		expect(requests[1].selectedSpanId).toBe('leaf');
	});

	it('refetches a reopened complete trace that may still be ingesting', async () => {
		const requests = serveWaterfall(SPANS.length);
		const first = renderWaterfallData('root');
		await waitFor(() =>
			expect(first.result.current.data.isFullDataLoaded).toBe(true),
		);
		first.unmount();
		seedSummary(true);

		renderWaterfallData('leaf');

		await waitFor(() => expect(requests).toHaveLength(2));
		expect(requests[1].selectedSpanId).toBe('leaf');
	});

	it('reopens a complete trace on another span from the cache', async () => {
		const requests = serveWaterfall(SPANS.length);
		seedSummary(false);
		const { result, rerender } = renderWaterfallData('root');
		await waitFor(() => expect(result.current.data.isFullDataLoaded).toBe(true));

		rerender({ traceId: '' });
		act(() => result.current.setSpanId('leaf'));
		rerender({ traceId: 't1' });

		await waitFor(() =>
			expect(result.current.data.selectedSpan?.span_id).toBe('leaf'),
		);
		expect(result.current.data.isFetchingTraceData).toBe(false);
		expect(requests).toHaveLength(1);
	});

	it('refetches a windowed trace on switching back to it', async () => {
		const requests = serveWaterfall(100);
		seedSummary(false);
		const { result, rerender } = renderWaterfallData('root');
		await waitFor(() => expect(requests).toHaveLength(1));

		rerender({ traceId: '' });
		act(() => result.current.setSpanId('leaf'));
		rerender({ traceId: 't1' });

		await waitFor(() => expect(requests).toHaveLength(2));
		expect(requests[1].selectedSpanId).toBe('leaf');
	});

	it('refetches a complete trace that may still be ingesting on switching back to it', async () => {
		const requests = serveWaterfall(SPANS.length);
		const { result, rerender } = renderWaterfallData('root');
		await waitFor(() => expect(result.current.data.isFullDataLoaded).toBe(true));
		seedSummary(true);

		rerender({ traceId: '' });
		act(() => result.current.setSpanId('leaf'));
		rerender({ traceId: 't1' });

		await waitFor(() => expect(requests).toHaveLength(2));
		expect(requests[1].selectedSpanId).toBe('leaf');
	});

	it('refetches a complete trace cached before it settled when reopened on another span', async () => {
		const requests = serveWaterfall(SPANS.length);
		const first = renderWaterfallData('root');
		await waitFor(() =>
			expect(first.result.current.data.isFullDataLoaded).toBe(true),
		);
		first.unmount();
		seedSummary(false, Date.now() - 7 * MINUTE_MS);
		backdateWaterfalls(Date.now() - 3 * MINUTE_MS);

		renderWaterfallData('leaf');

		await waitFor(() => expect(requests).toHaveLength(2));
		expect(requests[1].selectedSpanId).toBe('leaf');
	});

	it('refetches a complete trace cached before it settled on switching back to it', async () => {
		const requests = serveWaterfall(SPANS.length);
		const { result, rerender } = renderWaterfallData('root');
		await waitFor(() => expect(result.current.data.isFullDataLoaded).toBe(true));
		seedSummary(false, Date.now() - 7 * MINUTE_MS);
		backdateWaterfalls(Date.now() - 3 * MINUTE_MS);

		rerender({ traceId: '' });
		act(() => result.current.setSpanId('leaf'));
		rerender({ traceId: 't1' });

		await waitFor(() => expect(requests).toHaveLength(2));
		expect(requests[1].selectedSpanId).toBe('leaf');
	});
	it('keeps fetching windows when a cached complete trace comes back windowed', async () => {
		serveWaterfall(SPANS.length);
		const first = renderWaterfallData('root');
		await waitFor(() =>
			expect(first.result.current.data.isFullDataLoaded).toBe(true),
		);
		first.unmount();
		seedSummary(false, Date.now() - 7 * MINUTE_MS);
		backdateWaterfalls(Date.now() - 3 * MINUTE_MS);
		const requests = serveWaterfall(100);

		const { result } = renderWaterfallData('root');
		await waitFor(() => expect(requests).toHaveLength(1));
		await waitFor(() => expect(result.current.data.isFullDataLoaded).toBe(false));
		act(() => result.current.setSpanId('far'));

		await waitFor(() => expect(requests).toHaveLength(2));
		expect(requests[1].selectedSpanId).toBe('far');
	});

	it('keeps fetching windows when a complete trace reused from the cache refetches windowed', async () => {
		serveWaterfall(SPANS.length);
		seedSummary(false);
		const first = renderWaterfallData('root');
		await waitFor(() =>
			expect(first.result.current.data.isFullDataLoaded).toBe(true),
		);
		first.unmount();
		const { result } = renderWaterfallData('leaf');
		await waitFor(() =>
			expect(result.current.data.selectedSpan?.span_id).toBe('leaf'),
		);
		const requests = serveWaterfall(100);

		await act(() =>
			queryClient.invalidateQueries({
				queryKey: [REACT_QUERY_KEY.GET_TRACE_V4_WATERFALL, 't1'],
			}),
		);
		await waitFor(() => expect(result.current.data.isFullDataLoaded).toBe(false));
		act(() => result.current.setSpanId('far'));

		await waitFor(() =>
			expect(requests.map((r) => r.selectedSpanId)).toContain('far'),
		);
	});

	it('loads the span it is given instead of the url span', async () => {
		const requests = serveWaterfall(100);
		const { result } = renderWaterfallData('far', true, true, 'root');
		await waitFor(() =>
			expect(result.current.data.selectedSpan?.span_id).toBe('root'),
		);

		act(() => result.current.setSpanId('elsewhere'));
		await waitFor(() => expect(result.current.urlSpanId).toBe('elsewhere'));

		expect(result.current.data.interestedSpanId.spanId).toBe('root');
		expect(requests.map((r) => r.selectedSpanId)).toStrictEqual(['root']);
	});

	it('refetches a complete trace reopened on another span without the cache', async () => {
		const requests = serveWaterfall(SPANS.length);
		seedSummary(false);
		const first = renderWaterfallData('root', true, false);
		await waitFor(() =>
			expect(first.result.current.data.isFullDataLoaded).toBe(true),
		);
		first.unmount();

		renderWaterfallData('leaf', true, false);

		await waitFor(() => expect(requests).toHaveLength(2));
		expect(requests[1].selectedSpanId).toBe('leaf');
	});
});
