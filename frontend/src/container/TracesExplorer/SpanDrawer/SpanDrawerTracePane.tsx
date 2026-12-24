import { useWindowSize } from 'react-use';
import { ToggleGroup } from '@signozhq/ui/toggle-group';
import { ChartNoAxesGantt, Flame } from '@signozhq/icons';
import cx from 'classnames';
import type { UseTraceWaterfallDataResult } from 'pages/TraceDetailsV3/hooks/useTraceWaterfallData';
import TraceStoreSync from 'pages/TraceDetailsV3/stores/TraceStoreSync';
import TraceCounts from 'pages/TraceDetailsV3/TraceCounts/TraceCounts';
import MissingSpansBanner from 'pages/TraceDetailsV3/TraceDetailsHeader/MissingSpansBanner';
import { ResizableBox } from 'periscope/components/ResizableBox';

import {
	FLAMEGRAPH_UNAVAILABLE_TOOLTIP,
	TRACE_PANE_HEIGHT,
	TRACE_PANE_MAX_WINDOW_SHARE,
} from './constants';
import DrawerFlamegraph from './DrawerFlamegraph';
import DrawerWaterfall from './DrawerWaterfall';
import TraceViewLoader from './TraceViewLoader';
import type { UseDrawerTraceViewResult } from './useDrawerTraceView';

import styles from './SpanDrawerTracePane.module.scss';

type SpanDrawerTracePaneProps = {
	traceId: string;
	traceView: UseDrawerTraceViewResult;
	waterfall: UseTraceWaterfallDataResult;
	totalSpansCount: number | undefined;
	totalErrorSpansCount: number | undefined;
	hasMissingSpans: boolean;
};

/** One trace view above the span details, each scrolling on its own. */
function SpanDrawerTracePane({
	traceId,
	traceView,
	waterfall,
	totalSpansCount,
	totalErrorSpansCount,
	hasMissingSpans,
}: SpanDrawerTracePaneProps): JSX.Element {
	const { view, setView, isPending, areTabsShown, hasFlamegraph, mountedViews } =
		traceView;
	const { height: windowHeight } = useWindowSize();
	const maxHeight = Math.max(
		TRACE_PANE_HEIGHT.min,
		Math.min(
			TRACE_PANE_HEIGHT.max,
			Math.round(windowHeight * TRACE_PANE_MAX_WINDOW_SHARE),
		),
	);

	// Keyed by trace: the views keep the last trace's data while the next loads.
	let content = <TraceViewLoader />;
	if (!isPending) {
		content = (
			<div className={styles.viewStack}>
				{mountedViews.map((mountedView) => (
					<div
						key={mountedView}
						className={cx(styles.view, {
							[styles.hiddenView]: mountedView !== view,
						})}
					>
						{mountedView === 'waterfall' ? (
							<DrawerWaterfall key={traceId} traceId={traceId} waterfall={waterfall} />
						) : (
							<DrawerFlamegraph
								key={traceId}
								traceId={traceId}
								totalSpansCount={totalSpansCount}
							/>
						)}
					</div>
				))}
			</div>
		);
	}

	return (
		<TraceStoreSync>
			<div className={styles.pane} data-testid="span-drawer-trace-pane">
				<div className={styles.toolbar}>
					{areTabsShown && (
						<ToggleGroup
							variant="outlined"
							color="secondary"
							type="single"
							size="sm"
							value={view}
							onChange={(next: string): void => {
								if (next === 'flamegraph' || next === 'waterfall') {
									setView(next);
								}
							}}
							testId="span-drawer-trace-view"
							items={[
								{
									value: 'flamegraph',
									label: 'Flame Graph',
									prefix: <Flame size={12} />,
									disabled: !hasFlamegraph,
									disabledTooltip: FLAMEGRAPH_UNAVAILABLE_TOOLTIP,
								},
								{
									value: 'waterfall',
									label: 'Waterfall',
									prefix: <ChartNoAxesGantt size={12} />,
								},
							]}
						/>
					)}
					<span className={styles.spacer} />
					<TraceCounts
						totalSpansCount={totalSpansCount}
						totalErrorSpansCount={totalErrorSpansCount}
					/>
				</div>
				{hasMissingSpans && (
					<div className={styles.banner}>
						{/* A dismissal holds for this trace only. */}
						<MissingSpansBanner key={traceId} />
					</div>
				)}
				<ResizableBox
					className={styles.views}
					defaultHeight={TRACE_PANE_HEIGHT.default}
					minHeight={TRACE_PANE_HEIGHT.min}
					maxHeight={maxHeight}
				>
					{content}
				</ResizableBox>
			</div>
		</TraceStoreSync>
	);
}

export default SpanDrawerTracePane;
