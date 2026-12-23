import { ReactNode } from 'react';
import type {
	GetWaterfallV4200,
	SpantypesPostableWaterfallDTO,
	SpantypesWaterfallSpanDTO,
} from 'api/generated/services/sigNoz.schemas';
import { TracesTableRow } from 'container/TracesExplorer/TracesTable/getFieldColumn';
import { rest, server } from 'mocks-server/server';
import { waterfallSpan } from 'tests/fixtures/waterfallSpans';
import { getCurrentLocation } from 'lib/router/navigation';
import { useSelectedSpanId } from 'pages/TraceDetailsV3/hooks/useSelectedSpanId';
import { act, AllTheProviders, renderHook, waitFor } from 'tests/test-utils';

import { useDrawerSpan } from '../useDrawerSpan';

const span = (
	spanId: string,
	parentSpanId: string,
): SpantypesWaterfallSpanDTO =>
	waterfallSpan({
		span_id: spanId,
		parent_span_id: parentSpanId,
		trace_id: 'trace-1',
		level: parentSpanId ? 1 : 0,
		has_children: !parentSpanId,
	});

const listRow: TracesTableRow = {
	id: 'row-a',
	trace_id: 'trace-1',
	span_id: 'span-a',
	name: 'span-a',
	timestamp: '2026-11-19T13:28:21.309Z',
};

let requestedTraceIds: string[];
let requestedSpanIds: string[];
let totalSpansCount: number;

beforeEach(() => {
	requestedTraceIds = [];
	requestedSpanIds = [];
	totalSpansCount = 2;
	server.use(
		rest.post('*/api/v4/traces/:traceId/waterfall', async (req, res, ctx) => {
			const traceId = String(req.params.traceId);
			const body: SpantypesPostableWaterfallDTO = await req.json();
			requestedTraceIds.push(traceId);
			requestedSpanIds.push(body.selectedSpanId ?? '');
			if (traceId === 'failing-trace') {
				return res(ctx.status(500), ctx.json({ status: 'error' }));
			}
			if (traceId !== 'trace-1') {
				return res(ctx.status(404), ctx.json({ status: 'error' }));
			}
			const response: GetWaterfallV4200 = {
				status: 'success',
				data: {
					spans: [
						span('root', ''),
						span(body.selectedSpanId === 'far' ? 'far' : 'child', 'root'),
					],
					totalSpansCount,
					uncollapsedSpans: [],
					startTimestampMillis: 0,
					endTimestampMillis: 1,
				},
			};
			return res(ctx.delay(20), ctx.status(200), ctx.json(response));
		}),
	);
});

type HarnessProps = {
	traceId: string;
	row: TracesTableRow | null;
	isListLoading?: boolean;
	isWaterfallMounted?: boolean;
	isSummaryNotFound?: boolean;
};

const urlSpanId = (): string | null =>
	new URLSearchParams(getCurrentLocation().search).get('spanId');

const settle = async (): Promise<void> => {
	await act(async () => {
		await new Promise((resolve) => setTimeout(resolve, 60));
	});
};

const renderDrawerSpan = (initialProps: HarnessProps, spanId: string) =>
	renderHook(
		({
			traceId,
			row,
			isListLoading = false,
			isWaterfallMounted = false,
			isSummaryNotFound = false,
		}: HarnessProps) => {
			const [urlSpanId, setSpanId] = useSelectedSpanId();
			return {
				setSpanId,
				...useDrawerSpan({
					traceId,
					spanId: urlSpanId,
					row,
					isListLoading,
					isWaterfallMounted,
					isSummaryNotFound,
				}),
			};
		},
		{
			initialProps,
			wrapper: function Wrapper({ children }: { children: ReactNode }) {
				return (
					<AllTheProviders initialRoute={`/?spanId=${spanId}`}>
						{children}
					</AllTheProviders>
				);
			},
		},
	);

describe('useDrawerSpan', () => {
	it('shows a list row without fetching the trace', async () => {
		const { result } = renderDrawerSpan(
			{ traceId: 'trace-1', row: listRow },
			'span-a',
		);

		await settle();
		expect(result.current.span?.span_id).toBe('span-a');
		expect(requestedTraceIds).toStrictEqual([]);
	});

	it('waits for the list before fetching the trace', async () => {
		const { rerender } = renderDrawerSpan(
			{ traceId: 'trace-1', row: null, isListLoading: true },
			'child',
		);

		await settle();
		expect(requestedTraceIds).toStrictEqual([]);

		rerender({ traceId: 'trace-1', row: null, isListLoading: false });
		await waitFor(() => expect(requestedTraceIds).toStrictEqual(['trace-1']));
	});

	it('fetches the trace for a list row while the waterfall shows', async () => {
		const { result } = renderDrawerSpan(
			{ traceId: 'trace-1', row: listRow, isWaterfallMounted: true },
			'span-a',
		);

		await waitFor(() =>
			expect(result.current.waterfall.allSpans).toHaveLength(2),
		);
		expect(requestedTraceIds).toStrictEqual(['trace-1']);
		expect(result.current.span?.span_id).toBe('span-a');
	});

	it('shows a span outside the list from the trace', async () => {
		const { result } = renderDrawerSpan(
			{ traceId: 'trace-1', row: null },
			'child',
		);

		await waitFor(() => expect(result.current.span?.span_id).toBe('child'));
		expect(result.current.isStale).toBe(false);
	});

	it('keeps the last span dimmed while the next one loads', () => {
		const { result, rerender } = renderDrawerSpan(
			{ traceId: 'trace-1', row: listRow },
			'span-a',
		);

		rerender({ traceId: 'trace-1', row: null, isListLoading: true });
		act(() => result.current.setSpanId('child'));

		expect(result.current.span?.span_id).toBe('span-a');
		expect(result.current.isStale).toBe(true);
	});

	it('keeps the open span undimmed when a refetch drops its row', () => {
		const { result, rerender } = renderDrawerSpan(
			{ traceId: 'trace-1', row: listRow },
			'span-a',
		);

		rerender({ traceId: 'trace-1', row: null, isListLoading: true });

		expect(result.current.span?.span_id).toBe('span-a');
		expect(result.current.isStale).toBe(false);
	});

	it('keeps the open span when its row drops and the trace has no summary', async () => {
		const { result, rerender } = renderDrawerSpan(
			{ traceId: 'trace-1', row: listRow, isSummaryNotFound: true },
			'span-a',
		);

		rerender({ traceId: 'trace-1', row: null, isSummaryNotFound: true });
		await settle();

		expect(result.current.span?.span_id).toBe('span-a');
		expect(result.current.isTraceMissing).toBe(false);
		expect(result.current.isStale).toBe(false);
	});

	it('forgets the last span once the drawer closes', () => {
		const { result, rerender } = renderDrawerSpan(
			{ traceId: 'trace-1', row: listRow },
			'span-a',
		);

		rerender({ traceId: '', row: null, isListLoading: true });
		rerender({ traceId: 'trace-1', row: null, isListLoading: true });

		expect(result.current.span).toBeUndefined();
		expect(result.current.isStale).toBe(false);
	});

	it('falls back to the root span when the trace has no such span', async () => {
		const { result } = renderDrawerSpan(
			{ traceId: 'trace-1', row: null },
			'no-such-span',
		);

		await waitFor(() => expect(urlSpanId()).toBe('root'));
		expect(result.current.span?.span_id).toBe('root');
	});

	it('falls back to the root span of a windowed trace', async () => {
		totalSpansCount = 500;
		const { result } = renderDrawerSpan(
			{ traceId: 'trace-1', row: null },
			'no-such-span',
		);

		await waitFor(() => expect(urlSpanId()).toBe('root'));
		expect(result.current.span?.span_id).toBe('root');
	});

	it('shows a span outside the loaded window once its window loads', async () => {
		totalSpansCount = 500;
		const { result } = renderDrawerSpan(
			{ traceId: 'trace-1', row: null },
			'child',
		);
		await waitFor(() => expect(result.current.span?.span_id).toBe('child'));

		act(() => result.current.setSpanId('far'));

		await waitFor(() => expect(result.current.span?.span_id).toBe('far'));
		expect(urlSpanId()).toBe('far');
		expect(requestedSpanIds).toStrictEqual(['child', 'far']);
	});

	it('reports a trace that does not exist', async () => {
		const { result } = renderDrawerSpan(
			{ traceId: 'no-such-trace', row: null },
			'span-a',
		);

		await waitFor(() => expect(result.current.isTraceMissing).toBe(true));
		expect(result.current.span).toBeUndefined();
	});

	it('keeps a trace whose request fails for another reason', async () => {
		const { result } = renderDrawerSpan(
			{ traceId: 'failing-trace', row: null },
			'span-a',
		);

		await waitFor(() =>
			expect(result.current.traceError?.response?.status).toBe(500),
		);
		expect(result.current.isTraceMissing).toBe(false);
	});

	it('reports a trace without a summary as missing once the list settles, without fetching it', async () => {
		const { result, rerender } = renderDrawerSpan(
			{
				traceId: 'trace-1',
				row: null,
				isListLoading: true,
				isSummaryNotFound: true,
			},
			'span-a',
		);
		expect(result.current.isTraceMissing).toBe(false);

		rerender({ traceId: 'trace-1', row: null, isSummaryNotFound: true });

		expect(result.current.isTraceMissing).toBe(true);
		await waitFor(() =>
			expect(result.current.waterfall.isFetchingTraceData).toBe(false),
		);
		expect(requestedTraceIds).toStrictEqual([]);
	});
});
