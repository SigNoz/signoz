import { useState } from 'react';
import { FLAMEGRAPH_SPAN_LIMIT } from 'pages/TraceDetailsV3/TraceFlamegraph/constants';

export type TraceView = 'flamegraph' | 'waterfall';

type UseDrawerTraceViewParams = {
	traceId: string | null;
	/** Undefined until the open trace's summary has loaded. */
	totalSpansCount: number | undefined;
	isSummaryLoading: boolean;
};

export type UseDrawerTraceViewResult = {
	/** The view on screen; the waterfall when the flame graph is unavailable. */
	view: TraceView;
	setView: (view: TraceView) => void;
	/** The span count hasn't loaded, so no view is mounted yet. */
	isPending: boolean;
	/** False until a span count has loaded since the drawer opened. */
	areTabsShown: boolean;
	/** False above the flame graph limit. */
	hasFlamegraph: boolean;
	/** The views shown so far for the open trace; they stay mounted when hidden. */
	mountedViews: TraceView[];
	isWaterfallMounted: boolean;
};

/**
 * The trace view the drawer shows: Flame Graph first. A view loads when first
 * shown and stays mounted, so switching back neither remounts nor refetches it.
 */
export function useDrawerTraceView({
	traceId,
	totalSpansCount,
	isSummaryLoading,
}: UseDrawerTraceViewParams): UseDrawerTraceViewResult {
	const [chosenView, setView] = useState<TraceView>('flamegraph');

	const loadedHasFlamegraph = isSummaryLoading
		? undefined
		: (totalSpansCount ?? 0) <= FLAMEGRAPH_SPAN_LIMIT;

	// Moving to another trace keeps the last trace's tabs until its count loads.
	const [heldHasFlamegraph, setHeldHasFlamegraph] =
		useState(loadedHasFlamegraph);
	const tabsHasFlamegraph = traceId
		? (loadedHasFlamegraph ?? heldHasFlamegraph)
		: undefined;
	if (tabsHasFlamegraph !== heldHasFlamegraph) {
		setHeldHasFlamegraph(tabsHasFlamegraph);
	}

	const isPending = !!traceId && loadedHasFlamegraph === undefined;
	const hasFlamegraph = tabsHasFlamegraph ?? true;
	const view: TraceView = hasFlamegraph ? chosenView : 'waterfall';

	const [mounted, setMounted] = useState<{
		traceId: string | null;
		views: TraceView[];
	}>({ traceId, views: [] });
	let mountedViews = mounted.traceId === traceId ? mounted.views : [];
	if (!isPending && !mountedViews.includes(view)) {
		mountedViews = [...mountedViews, view];
	}
	if (mounted.traceId !== traceId || mountedViews !== mounted.views) {
		setMounted({ traceId, views: mountedViews });
	}

	return {
		view,
		setView,
		isPending,
		areTabsShown: tabsHasFlamegraph !== undefined,
		hasFlamegraph,
		mountedViews,
		isWaterfallMounted: mountedViews.includes('waterfall'),
	};
}
