import { useMemo } from 'react';
import { Button } from '@signozhq/ui/button';
import { ButtonGroup } from '@signozhq/ui/button-group';
import { ChevronDown, ChevronUp, CornerUpRight } from '@signozhq/icons';
import { HeaderAction } from 'components/DetailsPanel';
import { PANEL_TYPES } from 'constants/queryBuilder';
import type { UseRowNavigationResult } from 'components/TanStackTableView/useRowNavigation';
import {
	logOpenTraceClicked,
	OpenTraceSource,
} from 'container/TracesExplorer/events';
import { getTraceLink } from 'container/TracesExplorer/ListView/utils';
import { TracesTableRow } from 'container/TracesExplorer/TracesTable/getFieldColumn';
import NoData from 'pages/TraceDetailsV3/NoData/NoData';
import TraceError from 'pages/TraceDetailsV3/TraceWaterfall/TraceWaterfallStates/Error/Error';
import { SpanDetailVariant } from 'pages/TraceDetailsV3/SpanDetailsPanel/constants';
import SpanDetailsPanel from 'pages/TraceDetailsV3/SpanDetailsPanel/SpanDetailsPanel';
import { useTraceSummary } from 'pages/TraceDetailsV3/TraceDetailsHeader/useTraceSummary';
import { noop } from 'lodash-es';
import { openInNewTab } from 'utils/navigation';

import SpanDrawerTracePane from './SpanDrawerTracePane';
import { useArrowKeyNavigation } from './useArrowKeyNavigation';
import { useDrawerSpan } from './useDrawerSpan';
import { useDebouncedSpan } from './useDebouncedSpan';
import { useDrawerTraceView } from './useDrawerTraceView';

export type SpanDrawerProps = {
	traceId: string | null;
	spanId: string | null;
	/** The list row of the open span, when it is loaded. */
	row: TracesTableRow | null;
	onClose: () => void;
	/** Null when no list row anchors ↑/↓. */
	navigation: UseRowNavigationResult | null;
	/** The list has no rows for its query yet, so a missing `row` is not final. */
	isListLoading: boolean;
};

function SpanDrawer({
	traceId,
	spanId,
	row,
	onClose,
	navigation,
	isListLoading,
}: SpanDrawerProps): JSX.Element {
	const isOpen = !!traceId && !!spanId;
	const hasNavigation = navigation !== null;
	const goToPrev = navigation?.goToPrev ?? noop;
	const goToNext = navigation?.goToNext ?? noop;
	const isPrevDisabled = navigation?.isPrevDisabled ?? true;
	const isNextDisabled = navigation?.isNextDisabled ?? true;

	useArrowKeyNavigation({
		enabled: isOpen && hasNavigation,
		onPrev: goToPrev,
		onNext: goToNext,
	});

	const panelState = useMemo(
		() => ({ isOpen, open: (): void => {}, close: onClose }),
		[isOpen, onClose],
	);

	const {
		traceId: shownTraceId,
		spanId: shownSpanId,
		row: shownRow,
		isDebouncing,
	} = useDebouncedSpan({ traceId, spanId, row });
	// Each trace's own summary: the counts and the 404 must not describe the last one.
	const {
		data: traceSummary,
		isLoading: isTraceBoundsLoading,
		isNotFound: isSummaryNotFound,
	} = useTraceSummary(shownTraceId ?? '', {
		keepPreviousData: false,
		retry: false,
		isCacheEnabled: true,
	});
	const totalSpansCount = traceSummary?.totalSpansCount;
	const traceView = useDrawerTraceView({
		traceId: shownTraceId,
		totalSpansCount,
		isSummaryLoading: isTraceBoundsLoading,
	});

	const { span, isStale, isTraceMissing, traceError, waterfall } = useDrawerSpan(
		{
			traceId: shownTraceId,
			spanId: shownSpanId,
			row: shownRow,
			isListLoading,
			isWaterfallMounted: traceView.isWaterfallMounted,
			isSummaryNotFound,
		},
	);

	const headerActions = useMemo((): HeaderAction[] => {
		if (!shownTraceId || !shownSpanId) {
			return [];
		}
		// The trace page would be empty too.
		const actions: HeaderAction[] = isTraceMissing
			? []
			: [
					{
						key: 'view-full-trace',
						component: (
							<Button
								variant="outlined"
								color="secondary"
								size="sm"
								prefix={<CornerUpRight />}
								onClick={(): void => {
									logOpenTraceClicked(PANEL_TYPES.LIST, OpenTraceSource.SpanDrawer);
									openInNewTab(
										getTraceLink({ trace_id: shownTraceId, span_id: shownSpanId }),
									);
								}}
								testId="span-drawer-view-full-trace"
							>
								View full trace
							</Button>
						),
					},
				];
		if (!hasNavigation) {
			return actions;
		}
		return [
			...actions,
			{
				key: 'nav',
				component: (
					<ButtonGroup
						variant="outlined"
						color="secondary"
						size="sm"
						testId="span-drawer-nav"
						items={[
							{
								value: 'prev',
								icon: <ChevronUp />,
								ariaLabel: 'Previous span',
								onClick: goToPrev,
								disabled: isPrevDisabled,
								disabledTooltip: 'No previous span on this page',
							},
							{
								value: 'next',
								icon: <ChevronDown />,
								ariaLabel: 'Next span',
								onClick: goToNext,
								disabled: isNextDisabled,
								disabledTooltip: 'No next span on this page',
							},
						]}
					/>
				),
			},
		];
	}, [
		shownTraceId,
		shownSpanId,
		isTraceMissing,
		hasNavigation,
		goToPrev,
		goToNext,
		isPrevDisabled,
		isNextDisabled,
	]);

	return (
		<SpanDetailsPanel
			panelState={panelState}
			selectedSpan={span}
			variant={SpanDetailVariant.DRAWER}
			headerActions={headerActions}
			traceStartTime={traceSummary?.startTimestampMillis}
			traceEndTime={traceSummary?.endTimestampMillis}
			// The bounds are for the next span; hold the stale one's logs.
			isTraceBoundsLoading={isTraceBoundsLoading || isStale}
			isStale={isStale || isDebouncing}
			emptyState={
				isTraceMissing ? (
					<NoData />
				) : (
					traceError && <TraceError error={traceError} />
				)
			}
			tracePane={
				shownTraceId && !isTraceMissing && !isSummaryNotFound ? (
					<SpanDrawerTracePane
						traceId={shownTraceId}
						traceView={traceView}
						waterfall={waterfall}
						totalSpansCount={totalSpansCount}
						totalErrorSpansCount={traceSummary?.totalErrorSpansCount}
						hasMissingSpans={!!traceSummary?.hasMissingSpans}
					/>
				) : null
			}
		/>
	);
}

export default SpanDrawer;
