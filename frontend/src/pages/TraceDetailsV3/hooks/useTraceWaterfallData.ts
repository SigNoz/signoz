import {
	Dispatch,
	SetStateAction,
	useEffect,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
} from 'react';
import { useQueryClient } from '@tanstack/react-query';
import useGetTraceV4 from 'hooks/trace/useGetTraceV4';
import { findCompleteWaterfallParams } from 'hooks/trace/utils';
import { SpanV3 } from 'types/api/trace/getTraceV3';

import { setTraceStoreAvailableColorByFields } from '../stores/traceStore';
import { IInterestedSpan } from '../TraceWaterfall/types';
import { getAncestorSpanIds } from '../TraceWaterfall/utils';
import { getAvailableColorByFieldNames } from '../utils';
import { useSelectedSpanId } from './useSelectedSpanId';

type TraceV4Result = ReturnType<typeof useGetTraceV4>;

const NO_SPANS: SpanV3[] = [];

export interface UseTraceWaterfallDataResult {
	traceData: TraceV4Result['data'];
	isFetchingTraceData: boolean;
	/** `traceData` answers an earlier request for this trace; the current one hasn't returned. */
	isPreviousData: boolean;
	errorFetchingTraceData: TraceV4Result['error'];
	allSpans: SpanV3[];
	totalSpansCount: number;
	isFullDataLoaded: boolean;
	interestedSpanId: IInterestedSpan;
	setInterestedSpanId: Dispatch<SetStateAction<IInterestedSpan>>;
	uncollapsedNodes: string[];
	localUncollapsedNodes: Set<string>;
	setLocalUncollapsedNodes: Dispatch<SetStateAction<Set<string>>>;
	selectedSpan: SpanV3 | undefined;
	setSelectedSpan: Dispatch<SetStateAction<SpanV3 | undefined>>;
	selectedSpanId: string | undefined;
}

type UseTraceWaterfallDataOptions = {
	/** False skips the request; cached data for the trace is still returned. */
	enabled?: boolean;
	/** Serve a settled trace from the cache for 5 minutes. The explorer's span drawer turns it on; the trace page refetches on every open. It also reuses a cached complete waterfall fetched for another span. */
	isCacheEnabled?: boolean;
	/** The span to select and load; defaults to the url's `spanId`. */
	spanId?: string | null;
};

export function useTraceWaterfallData(
	traceId: string,
	{
		enabled = true,
		isCacheEnabled = false,
		spanId,
	}: UseTraceWaterfallDataOptions = {},
): UseTraceWaterfallDataResult {
	const [paramSpanId] = useSelectedSpanId();
	const targetSpanId = spanId === undefined ? paramSpanId : spanId;
	const [interestedSpanId, setInterestedSpanId] = useState<IInterestedSpan>(
		() => ({
			spanId: targetSpanId || '',
			isUncollapsed: !!targetSpanId,
		}),
	);
	const [uncollapsedNodes, setUncollapsedNodes] = useState<string[]>([]);
	const [localUncollapsedNodes, setLocalUncollapsedNodes] = useState<
		Set<string>
	>(new Set());
	const [selectedSpan, setSelectedSpan] = useState<SpanV3>();

	const selectedSpanId = targetSpanId || undefined;

	// A complete waterfall answers every selected span, so a cached one is reused
	// whichever span it was fetched for. Only one fetched after the trace settled is
	// reused: an earlier one can miss spans, and a trace that grew past the limit
	// comes back windowed.
	const queryClient = useQueryClient();
	const [cachedParamsOnMount] = useState(() =>
		isCacheEnabled
			? findCompleteWaterfallParams(queryClient, traceId)
			: undefined,
	);

	const allSpansRef = useRef<SpanV3[]>([]);
	const deepLinkResolvedRef = useRef(false);
	const fullDataLoadedRef = useRef(!!cachedParamsOnMount);

	// Once all spans are loaded (frontend mode) or found in the cache, freeze query
	// params so subsequent interestedSpanId changes don't trigger unnecessary refetches.
	const frozenParamsRef = useRef(
		cachedParamsOnMount ?? {
			selectedSpanId: interestedSpanId.spanId,
			isSelectedSpanIDUnCollapsed: interestedSpanId.isUncollapsed,
			uncollapsedSpans: uncollapsedNodes,
		},
	);

	// Hosts stay mounted across traces; each trace starts from scratch. The trace id is
	// state, not a ref, so a render React throws away resets again on its retry.
	const [resetTraceId, setResetTraceId] = useState(traceId);
	if (resetTraceId !== traceId) {
		setResetTraceId(traceId);
		allSpansRef.current = [];
		deepLinkResolvedRef.current = false;
		const cachedParams = isCacheEnabled
			? findCompleteWaterfallParams(queryClient, traceId)
			: undefined;
		fullDataLoadedRef.current = !!cachedParams;
		if (cachedParams) {
			frozenParamsRef.current = cachedParams;
		}
		setInterestedSpanId({
			spanId: targetSpanId || '',
			isUncollapsed: !!targetSpanId,
		});
		setUncollapsedNodes([]);
		setLocalUncollapsedNodes(new Set());
		setSelectedSpan(undefined);
	}

	// Refetch only when the target span isn't already loaded. Keeps row clicks
	// and other in-window URL navigation from triggering a backend window slide.
	useEffect(() => {
		if (!targetSpanId) {
			return;
		}
		const idx = allSpansRef.current.findIndex((s) => s.span_id === targetSpanId);
		if (idx !== -1) {
			setSelectedSpan(allSpansRef.current[idx]);
			return;
		}
		setInterestedSpanId({ spanId: targetSpanId, isUncollapsed: true });
	}, [targetSpanId]);

	const queryParams = fullDataLoadedRef.current
		? frozenParamsRef.current
		: {
				selectedSpanId: interestedSpanId.spanId,
				isSelectedSpanIDUnCollapsed: interestedSpanId.isUncollapsed,
				uncollapsedSpans: uncollapsedNodes,
			};

	const {
		data,
		isPlaceholderData: isPreviousData,
		isFetching: isFetchingTraceData,
		error: errorFetchingTraceData,
	} = useGetTraceV4(
		{
			traceId,
			uncollapsedSpans: queryParams.uncollapsedSpans,
			selectedSpanId: queryParams.selectedSpanId,
			isSelectedSpanIDUnCollapsed: queryParams.isSelectedSpanIDUnCollapsed,
		},
		{ enabled, isCacheEnabled },
	);

	// The placeholder would otherwise hand the last trace's spans to the next one.
	const dataTraceIdRef = useRef<string | undefined>(undefined);
	if (data && !isPreviousData) {
		dataTraceIdRef.current = traceId;
	}
	const traceData = dataTraceIdRef.current === traceId ? data : undefined;

	const allSpans = traceData?.payload?.spans ?? NO_SPANS;
	const totalSpansCount = traceData?.payload?.totalSpansCount || 0;

	const isFullDataLoaded =
		totalSpansCount > 0 && totalSpansCount <= allSpans.length;

	// Color-by options, gated on fields in loaded spans. Resource attrs are
	// trace-wide, so any window has the full set — no need to accumulate.
	const availableColorByFields = useMemo(() => {
		const spans = traceData?.payload?.spans;
		return spans?.length ? getAvailableColorByFieldNames(spans) : undefined;
	}, [traceData?.payload?.spans]);

	useEffect(() => {
		setTraceStoreAvailableColorByFields(availableColorByFields);
	}, [availableColorByFields]);

	// Lock the ref once all data is loaded, and unlock it when a refetch comes back
	// windowed: a trace can grow past the limit after its complete data was cached.
	if (isFullDataLoaded && !isFetchingTraceData && !fullDataLoadedRef.current) {
		fullDataLoadedRef.current = true;
		frozenParamsRef.current = {
			selectedSpanId: interestedSpanId.spanId,
			isSelectedSpanIDUnCollapsed: interestedSpanId.isUncollapsed,
			uncollapsedSpans: uncollapsedNodes,
		};
	} else if (
		fullDataLoadedRef.current &&
		traceData &&
		!isPreviousData &&
		!isFetchingTraceData &&
		!isFullDataLoaded
	) {
		fullDataLoadedRef.current = false;
	}

	useEffect(() => {
		allSpansRef.current = allSpans;
	}, [allSpans]);

	// Frontend mode: expand all parents by default when full data arrives. Before
	// paint, or the root row shows alone and is then rebuilt with the rest.
	useLayoutEffect(() => {
		if (isFullDataLoaded && allSpans.length > 0) {
			const parentIds = new Set(
				allSpans.filter((s) => s.has_children).map((s) => s.span_id),
			);
			setLocalUncollapsedNodes(parentIds);
		}
	}, [isFullDataLoaded, allSpans]);

	// Backend mode: sync uncollapsed state from API response
	useEffect(() => {
		if (
			!isFullDataLoaded &&
			traceData &&
			traceData.payload &&
			traceData.payload.uncollapsedSpans
		) {
			setUncollapsedNodes(traceData.payload.uncollapsedSpans);
		}
	}, [traceData, isFullDataLoaded]);

	// Tracks whether we've already done the initial URL→selectedSpan handoff
	//Lets `interestedSpanId` stay purely as the refetch trigger in frontend mode.
	useEffect(() => {
		if (deepLinkResolvedRef.current) {
			return;
		}
		if (allSpans.length === 0) {
			return;
		}
		if (selectedSpanId) {
			const span = allSpans.find((s) => s.span_id === selectedSpanId);
			if (!span) {
				// Span not in the current window — wait for more data (backend
				// pagination) before marking resolved.
				return;
			}
			setSelectedSpan(span);
		} else {
			setSelectedSpan((prev) => prev ?? allSpans[0]);
		}
		deepLinkResolvedRef.current = true;
	}, [selectedSpanId, allSpans]);

	// Frontend mode: auto-expand ancestors of the URL-targeted span so it's
	// visible. Keyed on URL `spanId`(selectedSpanId).
	useEffect(() => {
		if (!isFullDataLoaded || !selectedSpanId || allSpans.length === 0) {
			return;
		}
		const ancestors = getAncestorSpanIds(allSpans, selectedSpanId);
		if (ancestors.size === 0) {
			return;
		}
		setLocalUncollapsedNodes((prev) => {
			// Check if all ancestors are already expanded — avoid unnecessary state update
			let allPresent = true;
			for (const id of ancestors) {
				if (!prev.has(id)) {
					allPresent = false;
					break;
				}
			}
			if (allPresent) {
				return prev;
			}

			const next = new Set(prev);
			for (const id of ancestors) {
				next.add(id);
			}
			return next;
		});
	}, [isFullDataLoaded, selectedSpanId, allSpans]);

	return {
		traceData,
		isFetchingTraceData,
		isPreviousData,
		errorFetchingTraceData,
		allSpans,
		totalSpansCount,
		isFullDataLoaded,
		interestedSpanId,
		setInterestedSpanId,
		uncollapsedNodes,
		localUncollapsedNodes,
		setLocalUncollapsedNodes,
		selectedSpan,
		setSelectedSpan,
		selectedSpanId,
	};
}
