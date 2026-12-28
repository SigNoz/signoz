import { FLAMEGRAPH_SPAN_LIMIT } from 'pages/TraceDetailsV3/TraceFlamegraph/constants';
import { act, renderHook } from 'tests/test-utils';

import { useDrawerTraceView } from '../useDrawerTraceView';

type Props = Parameters<typeof useDrawerTraceView>[0];

const SMALL_TRACE: Props = {
	traceId: 'trace-1',
	totalSpansCount: 10,
	isSummaryLoading: false,
};
const BIG_TRACE: Props = {
	traceId: 'trace-big',
	totalSpansCount: FLAMEGRAPH_SPAN_LIMIT + 1,
	isSummaryLoading: false,
};
const LOADING_TRACE: Props = {
	traceId: 'trace-2',
	totalSpansCount: undefined,
	isSummaryLoading: true,
};

const renderTraceView = (initialProps: Props) =>
	renderHook((props: Props) => useDrawerTraceView(props), { initialProps });

describe('useDrawerTraceView', () => {
	it('opens on the flame graph', () => {
		const { result } = renderTraceView(SMALL_TRACE);

		expect(result.current).toMatchObject({
			view: 'flamegraph',
			hasFlamegraph: true,
			mountedViews: ['flamegraph'],
			isWaterfallMounted: false,
		});
	});

	it('shows the waterfall above the flame graph limit', () => {
		const { result } = renderTraceView(BIG_TRACE);

		expect(result.current).toMatchObject({
			view: 'waterfall',
			hasFlamegraph: false,
			mountedViews: ['waterfall'],
			isWaterfallMounted: true,
		});
	});

	it('keeps the flame graph at the limit', () => {
		const { result } = renderTraceView({
			...BIG_TRACE,
			totalSpansCount: FLAMEGRAPH_SPAN_LIMIT,
		});

		expect(result.current).toMatchObject({
			view: 'flamegraph',
			hasFlamegraph: true,
		});
	});

	it('offers the flame graph when the span count fails to load', () => {
		const { result } = renderTraceView({
			...LOADING_TRACE,
			isSummaryLoading: false,
		});

		expect(result.current).toMatchObject({
			view: 'flamegraph',
			isPending: false,
			areTabsShown: true,
			hasFlamegraph: true,
		});
	});

	it('hides the tabs once the drawer closes', () => {
		const { result, rerender } = renderTraceView(BIG_TRACE);

		rerender({ ...BIG_TRACE, traceId: null });

		expect(result.current).toMatchObject({
			isPending: false,
			areTabsShown: false,
			hasFlamegraph: true,
		});
	});

	it('mounts no view until the span count loads', () => {
		const { result } = renderTraceView(LOADING_TRACE);

		expect(result.current).toMatchObject({
			isPending: true,
			areTabsShown: false,
			mountedViews: [],
			isWaterfallMounted: false,
		});
	});

	it("keeps the last trace's tabs while the next span count loads", () => {
		const { result, rerender } = renderTraceView(BIG_TRACE);

		rerender(LOADING_TRACE);

		expect(result.current).toMatchObject({
			isPending: true,
			areTabsShown: true,
			hasFlamegraph: false,
		});
	});

	it('keeps the chosen tab on the next trace', () => {
		const { result, rerender } = renderTraceView(SMALL_TRACE);

		act(() => result.current.setView('waterfall'));
		rerender({ ...SMALL_TRACE, traceId: 'trace-3' });

		expect(result.current.view).toBe('waterfall');
	});

	it('keeps a shown view mounted after switching away', () => {
		const { result } = renderTraceView(SMALL_TRACE);

		act(() => result.current.setView('waterfall'));
		act(() => result.current.setView('flamegraph'));

		expect(result.current).toMatchObject({
			view: 'flamegraph',
			mountedViews: ['flamegraph', 'waterfall'],
			isWaterfallMounted: true,
		});
	});

	it('mounts only the current view on the next trace', () => {
		const { result, rerender } = renderTraceView(SMALL_TRACE);
		act(() => result.current.setView('waterfall'));
		act(() => result.current.setView('flamegraph'));

		rerender({ ...SMALL_TRACE, traceId: 'trace-3' });

		expect(result.current).toMatchObject({
			mountedViews: ['flamegraph'],
			isWaterfallMounted: false,
		});
	});
});
