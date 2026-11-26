import { ReactNode } from 'react';
import type {
	GetWaterfallV4200,
	SpantypesPostableWaterfallDTO,
	SpantypesWaterfallSpanDTO,
} from 'api/generated/services/sigNoz.schemas';
import { rest, server } from 'mocks-server/server';
import { act, AllTheProviders, renderHook, waitFor } from 'tests/test-utils';

import { useSelectedSpanId } from '../useSelectedSpanId';
import { useTraceWaterfallData } from '../useTraceWaterfallData';

const span = (
	spanId: string,
	parentSpanId: string,
	level: number,
): SpantypesWaterfallSpanDTO => ({
	span_id: spanId,
	parent_span_id: parentSpanId,
	trace_id: 't1',
	level,
	has_children: level < 2,
	name: spanId,
	time_unix: 1_700_000_000_000 + level,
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

const renderWaterfallData = (spanId: string) =>
	renderHook(
		() => ({
			data: useTraceWaterfallData('t1'),
			setSpanId: useSelectedSpanId()[1],
		}),
		{
			wrapper: function Wrapper({ children }: { children: ReactNode }) {
				return (
					<AllTheProviders initialRoute={`/trace/t1?spanId=${spanId}`}>
						{children}
					</AllTheProviders>
				);
			},
		},
	);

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
});
