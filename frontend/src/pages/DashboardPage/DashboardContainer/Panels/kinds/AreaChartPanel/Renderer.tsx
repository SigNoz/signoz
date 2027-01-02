import { useCallback, useMemo, useRef } from 'react';
import type { DashboardtypesAreaChartPanelSpecDTO } from 'api/generated/services/sigNoz.schemas';
import TimeSeries from 'lib/visualization/charts/TimeSeries/TimeSeries';
import ChartManager from 'lib/visualization/components/ChartManager/ChartManager';
import TooltipFooter from 'lib/visualization/panels/components/TooltipFooter';
import { PanelMode } from 'lib/visualization/panels/types';
import { useIsDarkMode } from 'hooks/useDarkMode';
import { useResizeObserver } from 'hooks/useDimensions';
import {
	useStableCallback,
	useStableChartConfig,
} from 'lib/uPlotV2/hooks/useStableChartConfig';
import { IRenderTooltipFooterArgs } from 'lib/uPlotV2/components/types';
import {
	flattenTimeSeries,
	getExecStats,
	getTimeSeriesResults,
} from 'pages/DashboardPage/DashboardContainer/queryV5/v5ResponseData';
import { prepareAlignedData } from 'pages/DashboardPage/DashboardContainer/queryV5/uplotData';
import { useTimezone } from 'providers/Timezone';

import NoData from '../../components/NoData/NoData';
import { useGroupByPerQuery } from '../../hooks/useGroupByPerQuery';
import { usePanelPinChange } from '../../hooks/usePanelPinChange';
import {
	seriesStructure,
	useTimeAxisLiveState,
} from '../../hooks/useTimeAxisChartState';
import PanelStyles from '../../panel.module.scss';
import { PanelRendererProps } from '../../types/rendererProps';
import {
	resolveDecimalPrecision,
	resolveLegendPosition,
	resolveStackMode,
} from '../../utils/chartAppearance/resolvers';
import { stepClickTimeRange } from '../../utils/drilldown/chartClickTimeRange';
import { enrichChartClick } from '../../utils/drilldown/enrichChartClick';
import { getBuilderQueries } from '../../utils/getBuilderQueries';
import { getPanelTimeRange } from '../../utils/getPanelTimeRange';
import { sortSeriesByMeanDesc } from '../../utils/sortSeriesByMean';

import { buildAreaChartConfig } from './utils/buildConfig';
import { ChartClickData } from 'lib/uPlotV2/plugins/TooltipPlugin/types';

function AreaChartPanelRenderer({
	panelId,
	panel,
	data,
	isFetching,
	refetch,
	onClick,
	onDragSelect,
	dashboardPreference,
	panelMode,
	onCloseStandaloneView,
	enableDrillDown,
	onPinChange,
}: PanelRendererProps<'signoz/AreaChartPanel'>): JSX.Element {
	const graphRef = useRef<HTMLDivElement>(null);
	const containerDimensions = useResizeObserver(graphRef);
	const isDarkMode = useIsDarkMode();
	const { timezone } = useTimezone();

	const spec = useMemo<DashboardtypesAreaChartPanelSpecDTO>(
		() => panel.spec.plugin.spec,
		[panel.spec.plugin.spec],
	);

	const builderQueries = useMemo(
		() => getBuilderQueries(panel.spec.queries),
		[panel.spec.queries],
	);

	// X-scale clamps come from the request that produced the data, so each panel
	// pins to the window it fetched — matters during drag-zoom transitions before
	// new data arrives.
	const { minTimeScale, maxTimeScale } = useMemo(() => {
		const { startTime, endTime } = getPanelTimeRange(data.requestPayload);
		return { minTimeScale: startTime, maxTimeScale: endTime };
	}, [data.requestPayload]);

	const groupByPerQuery = useGroupByPerQuery(builderQueries);

	const flatSeries = useMemo(
		() =>
			sortSeriesByMeanDesc(
				flattenTimeSeries(
					getTimeSeriesResults(data.response),
					data.legendMap ?? {},
				),
			),
		[data.response, data.legendMap],
	);

	const handlePinChange = usePanelPinChange({
		onPinChange,
		series: flatSeries,
	});

	const stepIntervals = getExecStats(data.response)?.stepIntervals;
	const stableDragSelect = useStableCallback(onDragSelect);

	// One builder per chart structure: a refresh with the same series updates the live
	// plot (setData + new x window) instead of rebuilding it. The window and the
	// partial-bucket markers reach the kept builder through useTimeAxisLiveState.
	const config = useStableChartConfig(
		() =>
			buildAreaChartConfig({
				panelId,
				spec,
				builderQueries,
				series: flatSeries,
				stepIntervals,
				isDarkMode,
				timezone,
				panelMode,
				minTimeScale,
				maxTimeScale,
				onDragSelect: stableDragSelect,
			}),
		{
			panelId,
			spec,
			builderQueries,
			series: seriesStructure(flatSeries),
			// Bar widths, hover proximity and the spanGaps floor follow the step, which
			// only changes with the window length, not on a refresh of the same range.
			stepIntervals,
			isDarkMode,
			timezone,
			panelMode,
			hasDragSelect: !!stableDragSelect,
			// TooltipPlugin mutates `config` for cursor sync; rebuild on syncMode change
			// so a fresh instance doesn't inherit stale sync settings (e.g. "No Sync").
			syncMode: dashboardPreference?.syncMode,
		},
	);
	useTimeAxisLiveState(config, {
		series: flatSeries,
		minTimeScale,
		maxTimeScale,
	});

	const chartData = useMemo(() => prepareAlignedData(flatSeries), [flatSeries]);

	const decimalPrecision = useMemo(
		() => resolveDecimalPrecision(spec.formatting?.decimalPrecision),
		[spec.formatting?.decimalPrecision],
	);

	const legendPosition = useMemo(() => {
		return resolveLegendPosition(spec.legend?.position);
	}, [spec.legend?.position]);

	// The standalone View modal shows V1's graph-manager legend below the chart:
	// Filter Series + per-series show/hide + Save. Series visibility auto-persists to
	// localStorage (STANDALONE_VIEW selection prefs), keyed by panelId.
	const layoutChildren = useMemo(
		() =>
			panelMode === PanelMode.STANDALONE_VIEW ? (
				<div className={PanelStyles.chartManagerContainer}>
					<ChartManager
						config={config}
						alignedData={chartData}
						yAxisUnit={spec.formatting?.unit}
						decimalPrecision={decimalPrecision}
						onCancel={onCloseStandaloneView}
					/>
				</div>
			) : null,
		[
			panelMode,
			config,
			chartData,
			spec.formatting?.unit,
			decimalPrecision,
			onCloseStandaloneView,
		],
	);

	const renderTooltipFooter = useCallback(
		({ isPinned, dismiss }: IRenderTooltipFooterArgs) => (
			<TooltipFooter
				id={panelId}
				isPinned={isPinned}
				canDrilldown={!!enableDrillDown}
				dismiss={dismiss}
			/>
		),
		[panelId, enableDrillDown],
	);

	// Keying on sync prefs forces a full chart teardown/re-mount so stale sync
	// settings aren't inherited — the only way to fully reset the uPlot instance.
	const key = `${dashboardPreference?.syncMode}-${dashboardPreference?.syncFilterMode}`;

	const handleChartClick = useCallback(
		(args: ChartClickData): void => {
			if (!onClick) {
				return;
			}
			const payload = enrichChartClick({
				clickData: args,
				series: flatSeries,
				builderQueries,
			});
			if (!payload) {
				return;
			}
			const timeRange = stepClickTimeRange({
				clickedDataTimestamp: args.clickedDataTimestamp,
				queryName: payload.context.queryName,
				builderQueries,
				stepInterval: getExecStats(data.response)?.stepIntervals?.[
					payload.context.queryName
				],
			});
			onClick({ ...payload, context: { ...payload.context, timeRange } });
		},
		[onClick, flatSeries, builderQueries, data.response],
	);

	return (
		<div
			ref={graphRef}
			data-testid="area-chart-renderer"
			className={PanelStyles.panelContainer}
		>
			{flatSeries.length === 0 && (
				<NoData isFetching={isFetching} onRetry={refetch} panel={panel} />
			)}
			{flatSeries.length > 0 &&
				containerDimensions.width > 0 &&
				containerDimensions.height > 0 && (
					<TimeSeries
						key={key}
						config={config}
						data={chartData}
						legendConfig={{ position: legendPosition }}
						layoutChildren={layoutChildren}
						groupByPerQuery={groupByPerQuery}
						canPinTooltip
						timezone={timezone}
						yAxisUnit={spec.formatting?.unit}
						decimalPrecision={decimalPrecision}
						width={containerDimensions.width}
						height={containerDimensions.height}
						syncMode={dashboardPreference?.syncMode}
						syncFilterMode={dashboardPreference?.syncFilterMode}
						stack={resolveStackMode(spec.visualization?.stack)}
						renderTooltipFooter={renderTooltipFooter}
						onClick={enableDrillDown ? handleChartClick : undefined}
						onPinChange={handlePinChange}
					/>
				)}
		</div>
	);
}

export default AreaChartPanelRenderer;
