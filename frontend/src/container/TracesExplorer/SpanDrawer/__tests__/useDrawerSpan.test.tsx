import { ReactNode } from 'react';
import type {
	GetWaterfallV4200,
	SpantypesWaterfallSpanDTO,
} from 'api/generated/services/sigNoz.schemas';
import { TracesTableRow } from 'container/TracesExplorer/TracesTable/getFieldColumn';
import { rest, server } from 'mocks-server/server';
import { useSelectedSpanId } from 'pages/TraceDetailsV3/hooks/useSelectedSpanId';
import { AllTheProviders, renderHook, waitFor } from 'tests/test-utils';

import { useDrawerSpan } from '../useDrawerSpan';

const span = (
	spanId: string,
	parentSpanId: string,
): SpantypesWaterfallSpanDTO => ({
	span_id: spanId,
	parent_span_id: parentSpanId,
	trace_id: 'trace-1',
	level: parentSpanId ? 1 : 0,
	has_children: !parentSpanId,
	name: spanId,
	time_unix: 1_700_000_000_000,
	duration_nano: 1_000_000,
	references: [],
	attributes: {},
	resource: {},
	events: [],
	flags: 0,
	has_error: false,
	is_remote: '',
	kind_string: '',
	response_status_code: '',
	status_code_string: '',
	status_message: '',
	sub_tree_node_count: 0,
});

const listRow: TracesTableRow = {
	id: 'row-a',
	trace_id: 'trace-1',
	span_id: 'span-a',
	name: 'span-a',
	timestamp: '2026-11-19T13:28:21.309Z',
};

let requestedTraceIds: string[];
let totalSpansCount: number;

beforeEach(() => {
	requestedTraceIds = [];
	totalSpansCount = 2;
	server.use(
		rest.post('*/api/v4/traces/:traceId/waterfall', (req, res, ctx) => {
			const traceId = String(req.params.traceId);
			requestedTraceIds.push(traceId);
			if (traceId === 'failing-trace') {
				return res(ctx.status(500), ctx.json({ status: 'error' }));
			}
			if (traceId !== 'trace-1') {
				return res(ctx.status(404), ctx.json({ status: 'error' }));
			}
			const body: GetWaterfallV4200 = {
				status: 'success',
				data: {
					spans: [span('root', ''), span('child', 'root')],
					totalSpansCount,
					uncollapsedSpans: [],
					startTimestampMillis: 0,
					endTimestampMillis: 1,
				},
			};
			return res(ctx.delay(20), ctx.status(200), ctx.json(body));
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

const renderDrawerSpan = (initialProps: HarnessProps, spanId: string) =>
	renderHook(
		({
			traceId,
			row,
			isListLoading = false,
			isWaterfallMounted = false,
			isSummaryNotFound = false,
		}: HarnessProps) => {
			const [urlSpanId] = useSelectedSpanId();
			return {
				urlSpanId,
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

		await waitFor(() =>
			expect(result.current.waterfall.isFetchingTraceData).toBe(false),
		);
		expect(result.current.span?.span_id).toBe('span-a');
		expect(requestedTraceIds).toStrictEqual([]);
	});

	it('waits for the list before fetching the trace', async () => {
		const { result } = renderDrawerSpan(
			{ traceId: 'trace-1', row: null, isListLoading: true },
			'span-a',
		);

		await waitFor(() =>
			expect(result.current.waterfall.isFetchingTraceData).toBe(false),
		);
		expect(requestedTraceIds).toStrictEqual([]);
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

		rerender({ traceId: 'trace-1', row: null });

		expect(result.current.span?.span_id).toBe('span-a');
		expect(result.current.isStale).toBe(true);
	});

	it('falls back to the root span when the trace has no such span', async () => {
		const { result } = renderDrawerSpan(
			{ traceId: 'trace-1', row: null },
			'no-such-span',
		);

		await waitFor(() => expect(result.current.urlSpanId).toBe('root'));
		expect(result.current.span?.span_id).toBe('root');
	});

	it('falls back to the root span of a windowed trace', async () => {
		totalSpansCount = 500;
		const { result } = renderDrawerSpan(
			{ traceId: 'trace-1', row: null },
			'no-such-span',
		);

		await waitFor(() => expect(result.current.urlSpanId).toBe('root'));
		expect(result.current.span?.span_id).toBe('root');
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
			expect(result.current.waterfall.errorFetchingTraceData).toBeTruthy(),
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
