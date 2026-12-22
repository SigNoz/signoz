import TraceFlamegraph from 'pages/TraceDetailsV3/TraceFlamegraph/TraceFlamegraph';

import { NO_FILTERED_SPANS } from './constants';
import { TRACE_VIEW_LOADER } from './TraceViewLoader';

type DrawerFlamegraphProps = {
	traceId: string;
	totalSpansCount: number | undefined;
};

function DrawerFlamegraph({
	traceId,
	totalSpansCount,
}: DrawerFlamegraphProps): JSX.Element {
	return (
		<TraceFlamegraph
			traceId={traceId}
			filteredSpanIds={NO_FILTERED_SPANS}
			isFilterActive={false}
			// Only a sampled flame graph reads it, and the drawer never shows one.
			selectedSpan={undefined}
			totalSpansCount={totalSpansCount ?? 0}
			loadingFallback={TRACE_VIEW_LOADER}
			isCacheEnabled
		/>
	);
}

export default DrawerFlamegraph;
