import { ReactNode } from 'react';
import type {
	GetTraceSummary200,
	GetWaterfallV4200,
	SpantypesPostableWaterfallDTO,
	SpantypesWaterfallSpanDTO,
} from 'api/generated/services/sigNoz.schemas';
import { getGetTraceSummaryQueryKey } from 'api/generated/services/tracedetail';
import { rest, server } from 'mocks-server/server';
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

const renderWaterfallData = (spanId: string, enabled = true) =>
	renderHook(
		({ traceId }: { traceId: string }) => ({
			data: useTraceWaterfallData(traceId, { enabled }),
			setSpanId: useSelectedSpanId()[1],
		}),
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

const seedSummary = (hasMissingSpans: boolean): void => {
	const summary: GetTraceSummary200 = {
		status: 'success',
		data: {
			hasMissingSpans,
			rootServiceName: 'frontend',
			rootServiceEntryPoint: 'GET /',
			rootSpanStatusCode: 'Unset',
			startTimestampMillis: 0,
			endTimestampMillis: 0,
			totalSpansCount: SPANS.length,
			totalErrorSpansCount: 0,
		},
	};
	queryClient.setQueryData(
		getGetTraceSummaryQueryKey({ traceID: 't1' }),
		summary,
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
});
