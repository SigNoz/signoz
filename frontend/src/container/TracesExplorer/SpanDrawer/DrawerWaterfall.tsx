import type { UseTraceWaterfallDataResult } from 'pages/TraceDetailsV3/hooks/useTraceWaterfallData';
import TraceWaterfall from 'pages/TraceDetailsV3/TraceWaterfall/TraceWaterfall';

import { NO_FILTERED_SPANS, TRACE_VIEW_LOADER } from './constants';

type DrawerWaterfallProps = {
	traceId: string;
	waterfall: UseTraceWaterfallDataResult;
};

function DrawerWaterfall({
	traceId,
	waterfall,
}: DrawerWaterfallProps): JSX.Element {
	return (
		<TraceWaterfall
			traceId={traceId}
			traceData={waterfall.traceData}
			isFetchingTraceData={waterfall.isFetchingTraceData}
			errorFetchingTraceData={waterfall.errorFetchingTraceData}
			interestedSpanId={waterfall.interestedSpanId}
			setInterestedSpanId={waterfall.setInterestedSpanId}
			uncollapsedNodes={waterfall.uncollapsedNodes}
			isFullDataLoaded={waterfall.isFullDataLoaded}
			localUncollapsedNodes={waterfall.localUncollapsedNodes}
			setLocalUncollapsedNodes={waterfall.setLocalUncollapsedNodes}
			selectedSpan={waterfall.selectedSpan}
			setSelectedSpan={waterfall.setSelectedSpan}
			filteredSpanIds={NO_FILTERED_SPANS}
			isFilterActive={false}
			loadingFallback={TRACE_VIEW_LOADER}
		/>
	);
}

export default DrawerWaterfall;
