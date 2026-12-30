import { memo, useCallback, useMemo, useRef } from 'react';
// eslint-disable-next-line no-restricted-imports
import { useDispatch, useSelector } from 'react-redux';
import { useAppLocation } from 'lib/router/useAppLocation';
import Spinner from 'components/Spinner';
import { QueryParams } from 'constants/query';
import BarChart from 'lib/visualization/charts/BarChart/BarChart';
import { useResizeObserver } from 'hooks/useDimensions';
import { useSafeNavigate } from 'hooks/useSafeNavigate';
import GetMinMax from 'lib/getMinMax';
import { LegendPosition } from 'lib/uPlotV2/components/types';
import { StackMode } from 'lib/uPlotV2/config/types';
import { useTimezone } from 'providers/Timezone';
import { UpdateTimeInterval } from 'store/actions';
import { AppState } from 'store/reducers';
import { GlobalReducer } from 'types/reducer/globalTime';
import { buildUrl } from 'lib/urlParams/url';
import { getUnstableCurrentUrl } from 'utils/getUnstableCurrentUrl';

import { LogsExplorerChartProps } from './LogsExplorerChart.interfaces';
import { useLogsExplorerChartConfig } from './useLogsExplorerChartConfig';

import './LogsExplorerChart.styles.scss';

// Axis and tooltip format separately; both need this or only one abbreviates.
const Y_AXIS_UNIT = 'short';

function LogsExplorerChart({
	data,
	isLoading,
	isLabelEnabled = true,
	className,
	isLogsExplorerViews = false,
	isShowingLiveLogs = false,
}: LogsExplorerChartProps): JSX.Element {
	const dispatch = useDispatch();
	const location = useAppLocation();
	const { safeNavigate } = useSafeNavigate();

	// Access global time state for min/max range
	const { minTime, maxTime } = useSelector<AppState, GlobalReducer>(
		(state) => state.globalTime,
	);

	const onDragSelect = useCallback(
		(start: number, end: number): void => {
			// Do not allow dragging on live logs chart
			if (isShowingLiveLogs) {
				return;
			}

			const startTimestamp = Math.trunc(start);
			const endTimestamp = Math.trunc(end);

			if (startTimestamp !== endTimestamp) {
				dispatch(UpdateTimeInterval('custom', [startTimestamp, endTimestamp]));
			}

			const { maxTime, minTime } = GetMinMax('custom', [
				startTimestamp,
				endTimestamp,
			]);

			const url = getUnstableCurrentUrl();
			url.query.set(QueryParams.startTime, minTime.toString());
			url.query.set(QueryParams.endTime, maxTime.toString());
			url.query.delete(QueryParams.relativeTime);
			// Remove Hidden Filters from URL query parameters on time change
			url.query.delete(QueryParams.activeLogId);
			const generatedUrl = buildUrl(location.pathname, url);
			safeNavigate(generatedUrl);
		},
		[dispatch, location.pathname, safeNavigate, isShowingLiveLogs],
	);

	// uPlot plots the series on a seconds-based x scale
	const { minTimeScale, maxTimeScale } = useMemo(
		() => ({
			minTimeScale: minTime ? Math.floor(minTime / 1e9) : undefined,
			maxTimeScale: maxTime ? Math.floor(maxTime / 1e9) : undefined,
		}),
		[minTime, maxTime],
	);

	const { timezone } = useTimezone();
	const graphRef = useRef<HTMLDivElement>(null);
	const dimensions = useResizeObserver(graphRef);

	const { config, chartData } = useLogsExplorerChartConfig({
		data,
		isLogsExplorerViews,
		isLabelEnabled,
		onDragSelect,
		minTimeScale,
		maxTimeScale,
		yAxisUnit: Y_AXIS_UNIT,
	});

	return (
		<div ref={graphRef} className={`${className} logs-frequency-chart-container`}>
			{isLoading ? (
				<div className="logs-frequency-chart-loading">
					<Spinner size="default" height="100%" />
				</div>
			) : (
				<BarChart
					config={config}
					data={chartData}
					width={dimensions.width}
					height={dimensions.height}
					stack={isLogsExplorerViews ? StackMode.Normal : StackMode.None}
					showLegend={isLabelEnabled}
					legendConfig={{ position: LegendPosition.BOTTOM }}
					timezone={timezone}
					data-testid="logs-frequency-chart"
					yAxisUnit={Y_AXIS_UNIT}
				/>
			)}
		</div>
	);
}

export default memo(LogsExplorerChart);
