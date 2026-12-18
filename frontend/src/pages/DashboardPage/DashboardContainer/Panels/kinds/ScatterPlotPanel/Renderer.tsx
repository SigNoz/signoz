import { DRILLDOWN_HINT } from 'lib/visualization/tooltip/hints';
import { type ReactNode, useCallback, useMemo, useRef } from 'react';
import { ChartScatter } from '@signozhq/icons';
import {
	type DashboardtypesScatterPlotPanelSpecDTO,
	DashboardtypesThresholdAxisDTO,
} from 'api/generated/services/sigNoz.schemas';
import { useIsDarkMode } from 'hooks/useDarkMode';
import { useResizeObserver } from 'hooks/useDimensions';
import type { ScatterPointLabel } from 'lib/uPlotV2/plugins/ScatterPlugin/types';
import type { ScatterPointClick } from 'lib/visualization/charts/types';
import Scatter from 'lib/visualization/charts/Scatter/Scatter';
import {
	buildScatterConfig,
	prepareScatterChartData,
} from 'lib/visualization/charts/Scatter/utils';

import NoData from '../../components/NoData/NoData';
import PanelMessage from '../../components/PanelMessage/PanelMessage';
import PanelStyles from '../../panel.module.scss';
import type { PanelRendererProps } from '../../types/rendererProps';
import {
	pickBuilderQueryName,
	resolveInteractionContext,
} from '../../interactions/resolveContext';
import { getBuilderQueries } from '../../utils/getBuilderQueries';
import { getPanelTimeRange } from '../../utils/getPanelTimeRange';
import {
	resolveDecimalPrecision,
	resolveLegendPosition,
} from '../../utils/chartAppearance/resolvers';
import {
	resolveSelectionPreferencesSource,
	shouldSaveSelectionPreference,
} from '../../utils/selectionPreferences';

import { ScatterPlotDataStatus } from './types';
import { getAxisThresholds, toScatterAxisOptions } from './utils/axisOptions';
import { findGroupByMismatch } from './utils/groupByMismatch';
import { getScatterPlotData } from './utils/getScatterPlotData';
import { getScatterPlotEmptyMessage } from './utils/messages';
import { resolvePointOpacity, resolvePointSize } from './utils/points';

import styles from './Renderer.module.scss';
import { useTooltipPinAnalytics } from '../../interactions/useTooltipPinAnalytics';

function ScatterPlotPanelRenderer({
	panelId,
	panel,
	data,
	isFetching,
	refetch,
	panelMode,
	interactions,
}: PanelRendererProps<'signoz/ScatterPlotPanel'>): JSX.Element {
	const graphRef = useRef<HTMLDivElement>(null);
	const containerDimensions = useResizeObserver(graphRef);
	const isDarkMode = useIsDarkMode();

	const spec = useMemo<DashboardtypesScatterPlotPanelSpecDTO>(
		() => panel.spec.plugin.spec,
		[panel.spec.plugin.spec],
	);

	const scatterData = useMemo(
		() => getScatterPlotData(data, spec),
		[data, spec],
	);

	const decimalPrecision = useMemo(
		() => resolveDecimalPrecision(spec.formatting?.decimalPrecision),
		[spec.formatting?.decimalPrecision],
	);

	const legendPosition = useMemo(
		() => resolveLegendPosition(spec.legend?.position),
		[spec.legend?.position],
	);

	const builderQueries = useMemo(
		() => getBuilderQueries(panel.spec.queries || []),
		[panel.spec.queries],
	);

	const groupByMismatch = useMemo(
		() => findGroupByMismatch(builderQueries),
		[builderQueries],
	);

	const emptyMessage = getScatterPlotEmptyMessage(scatterData, groupByMismatch);

	const readyData =
		scatterData.status === ScatterPlotDataStatus.Ready &&
		scatterData.drawnGroups > 0
			? scatterData
			: undefined;

	const config = useMemo(
		() =>
			readyData
				? buildScatterConfig({
						id: panelId,
						series: readyData.series,
						isDarkMode,
						x: toScatterAxisOptions(
							spec.axes?.x,
							readyData.channels.x.unit,
							getAxisThresholds(spec.thresholds, DashboardtypesThresholdAxisDTO.x),
						),
						y: toScatterAxisOptions(
							spec.axes?.y,
							readyData.channels.y.unit,
							getAxisThresholds(spec.thresholds, DashboardtypesThresholdAxisDTO.y),
						),
						pointSize: resolvePointSize(spec.chartAppearance?.points),
						fillOpacity: resolvePointOpacity(spec.chartAppearance?.points),
						colorMapping: spec.legend?.customColors ?? {},
						decimalPrecision,
						selectionPreferencesSource: resolveSelectionPreferencesSource(panelMode),
						shouldSaveSelectionPreference: shouldSaveSelectionPreference(panelMode),
					})
				: undefined,
		[
			readyData,
			panelId,
			isDarkMode,
			spec.axes?.x,
			spec.axes?.y,
			spec.chartAppearance?.points,
			spec.legend?.customColors,
			spec.thresholds,
			decimalPrecision,
			panelMode,
		],
	);

	const chartData = useMemo(
		() => (readyData ? prepareScatterChartData(readyData.series) : undefined),
		[readyData],
	);

	const resolvePointGroupValues = useCallback(
		(seriesIndex: number, dataIndex: number): ScatterPointLabel[] =>
			readyData?.pointLabels[seriesIndex - 1]?.[dataIndex] ?? [],
		[readyData],
	);

	// A dot is placed by both queries, but Y is usually what was measured.
	const tooltipActions = useMemo(
		() =>
			interactions &&
			readyData &&
			((
				{ seriesIndex, dataIndex, color }: ScatterPointClick,
				dismiss: () => void,
			): ReactNode => {
				const context = resolveInteractionContext({
					panelId,
					queryName: pickBuilderQueryName(
						[readyData.axisQueries.y, readyData.axisQueries.x],
						builderQueries,
					),
					builderQueries,
					labels: Object.fromEntries(
						(readyData.pointLabels[seriesIndex - 1]?.[dataIndex] ?? []).map(
							(point) => [point.key, point.value],
						),
					),
					timeRange: getPanelTimeRange(data.requestPayload),
					label: readyData.series[seriesIndex - 1]?.label ?? '',
					color,
				});
				return context && interactions.renderActions(context, dismiss);
			}),
		[interactions, readyData, panelId, builderQueries, data.requestPayload],
	);

	const onTooltipPinChange = useTooltipPinAnalytics(panelId);

	return (
		<div
			data-testid="scatter-plot-panel-renderer"
			className={PanelStyles.panelContainer}
		>
			{!readyData && emptyMessage && (
				<PanelMessage
					icon={<ChartScatter size={18} />}
					title={emptyMessage.title}
					description={emptyMessage.description}
					data-testid="scatter-plot-empty-message"
				/>
			)}
			{!readyData && !emptyMessage && (
				<NoData isFetching={isFetching} onRetry={refetch} panel={panel} />
			)}
			{/* Stays mounted through the empty states: the size observer is bound to this node. */}
			<div
				ref={graphRef}
				className={styles.chart}
				hidden={!readyData}
				data-testid="scatter-plot-chart-area"
			>
				{readyData &&
					config &&
					chartData &&
					containerDimensions.width > 0 &&
					containerDimensions.height > 0 && (
						<Scatter
							key={panelId}
							config={config}
							data={chartData}
							channels={readyData.channels}
							resolvePointGroupValues={resolvePointGroupValues}
							legendConfig={{ position: legendPosition }}
							decimalPrecision={decimalPrecision}
							canPinTooltip
							onTooltipPinChange={onTooltipPinChange}
							width={containerDimensions.width}
							height={containerDimensions.height}
							tooltipHint={interactions ? DRILLDOWN_HINT : undefined}
							tooltipActions={tooltipActions || undefined}
							data-testid="scatter-plot-chart"
						/>
					)}
			</div>
		</div>
	);
}

export default ScatterPlotPanelRenderer;
