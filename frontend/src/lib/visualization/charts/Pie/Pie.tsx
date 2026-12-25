import { useCallback, useMemo, useRef } from 'react';
import { Color } from '@signozhq/design-tokens';
import cx from 'classnames';
import { getYAxisFormattedValue } from 'components/Graph/yAxisConfig';
import { arc as d3Arc, pie as d3Pie, PieArcDatum } from 'd3-shape';
import { useResizeObserver } from 'hooks/useDimensions';
import PortalTooltip from 'lib/visualization/components/PortalTooltip/PortalTooltip';
import Legend from 'lib/uPlotV2/components/Legend/Legend';
import { LegendPosition } from 'lib/uPlotV2/components/types';
import { LegendItem } from 'lib/uPlotV2/config/types';

import { PieChartProps, PieSlice } from 'lib/visualization/charts/types';
import { calculateChartDimensions } from 'lib/visualization/charts/utils';

import { useLegendVisibility } from 'lib/visualization/hooks/useLegendVisibility';
import PieArc from 'lib/visualization/charts/Pie/components/PieArc/PieArc';
import { groupPieSlices } from 'lib/visualization/charts/Pie/utils/groupPieSlices';
import PieCenterLabel from 'lib/visualization/charts/Pie/components/PieCenterLabel/PieCenterLabel';
import PieTooltipContent from 'lib/visualization/charts/Pie/components/PieTooltip/PieTooltipContent';
import styles from 'lib/visualization/charts/Pie/Pie.module.scss';
import { usePieTooltip } from 'lib/visualization/charts/Pie/hooks/usePieTooltip';
import { getFillColor } from 'lib/visualization/charts/Pie/utils/colors';
import { getDonutGeometry } from 'lib/visualization/charts/Pie/utils/geometry';
import { compareSlices } from 'lib/visualization/charts/Pie/utils/slices';

/**
 * Donut chart rendered with d3-shape. Splits its area into chart + legend with the
 * same `calculateChartDimensions` logic as the uPlot charts (right column /
 * up-to-two bottom rows), renders the shared chart Legend, and delegates the
 * arcs and centre total to PieArc / PieCenterLabel. Pure presentation — slices
 * are pre-resolved by the caller.
 */
export default function Pie({
	data,
	yAxisUnit,
	decimalPrecision,
	isDarkMode,
	position = LegendPosition.BOTTOM,
	id,
	onSliceClick,
	'data-testid': testId,
}: PieChartProps): JSX.Element {
	const labels = useMemo(() => data.map((slice) => slice.label), [data]);

	const { hiddenKeys, focusedSeriesIndex, setFocusedKey, onLegendAction } =
		useLegendVisibility({ keys: labels, id });

	const legendItems = useMemo<LegendItem[]>(
		() =>
			data.map((slice, index) => ({
				seriesIndex: index,
				label: slice.label,
				color: slice.color,
				show: !hiddenKeys.has(slice.label),
			})),
		[data, hiddenKeys],
	);

	// Hidden slices drop out before grouping, so Other and the centre total recompute.
	const visibleData = useMemo(
		() =>
			groupPieSlices(
				data.filter((slice) => !hiddenKeys.has(slice.label)),
				isDarkMode,
			),
		[data, hiddenKeys, isDarkMode],
	);

	// A series folded into Other highlights the Other arc.
	const drawnColorByLabel = useMemo(
		() =>
			new Map(
				visibleData.flatMap((slice) =>
					(slice.groupedMembers ?? [slice]).map((entry): [string, string] => [
						entry.label,
						slice.color,
					]),
				),
			),
		[visibleData],
	);

	const wrapperRef = useRef<HTMLDivElement>(null);
	const { width: containerWidth, height: containerHeight } =
		useResizeObserver(wrapperRef);

	// Reuse the uPlot chart/legend split so the donut + legend get the same area
	// allocation (right column, or up-to-two bottom rows) as every other panel.
	const {
		width,
		height,
		legendWidth,
		legendHeight,
		averageLegendWidth,
		showLegendSearch,
	} = useMemo(
		() =>
			calculateChartDimensions({
				containerWidth,
				containerHeight,
				legendConfig: { position },
				seriesLabels: labels,
			}),
		[containerWidth, containerHeight, position, labels],
	);

	// Donut geometry derived from the allocated chart box, sized to leave room
	// for the external leader labels (see getDonutGeometry).
	const { size, radius, innerRadius } = useMemo(
		() => getDonutGeometry(width, height),
		[width, height],
	);

	const totalValue = useMemo(
		() => visibleData.reduce((sum, slice) => sum + slice.value, 0),
		[visibleData],
	);

	const formatValue = useCallback(
		(value: number): string =>
			getYAxisFormattedValue(
				value.toString(),
				yAxisUnit || 'none',
				decimalPrecision,
			),
		[yAxisUnit, decimalPrecision],
	);

	const {
		tooltipOpen,
		tooltipTop,
		tooltipLeft,
		tooltipData,
		containerRef,
		containerBounds,
		isPinned,
		unpin,
		handleSliceHover,
		handleSliceLeave,
		handleSliceClick,
		handleMemberClick,
	} = usePieTooltip({
		slices: visibleData,
		chartRef: wrapperRef,
		formatValue,
		setFocusedKey,
		onSliceClick,
	});

	const labelColor = isDarkMode ? Color.BG_VANILLA_100 : Color.BG_INK_400;
	const hoveredColor = tooltipOpen ? tooltipData?.slice.color : undefined;
	const activeColor =
		hoveredColor ??
		(focusedSeriesIndex !== null
			? (drawnColorByLabel.get(labels[focusedSeriesIndex]) ?? null)
			: null);

	// The tooltip re-renders Pie on every mouse move; a stable element lets React skip the legend.
	const legend = useMemo(
		() => (
			<Legend
				items={legendItems}
				position={position}
				averageLegendWidth={averageLegendWidth}
				showSearch={showLegendSearch}
				focusedSeriesIndex={focusedSeriesIndex}
				onAction={onLegendAction}
			/>
		),
		[
			legendItems,
			position,
			averageLegendWidth,
			showLegendSearch,
			focusedSeriesIndex,
			onLegendAction,
		],
	);

	const arcs = d3Pie<PieSlice>()
		.value((slice) => slice.value)
		.sort(compareSlices)
		.padAngle(0.01)(visibleData);
	const arcPath = d3Arc<PieArcDatum<PieSlice>>()
		.innerRadius(innerRadius)
		.outerRadius(radius)
		.cornerRadius(3);

	if (!data.length) {
		return (
			<div
				ref={wrapperRef}
				className={styles.pieChartWrapper}
				data-testid={testId}
			>
				<div className={styles.pieChartNoData}>No data</div>
			</div>
		);
	}

	const isRightLegend = position === LegendPosition.RIGHT;

	return (
		<div
			ref={wrapperRef}
			className={styles.pieChartWrapper}
			style={{ flexDirection: isRightLegend ? 'row' : 'column' }}
			data-testid={testId}
		>
			<div className={styles.pieChartContainer} style={{ width, height }}>
				{size > 0 && (
					<svg width={width} height={height} ref={containerRef}>
						<g transform={`translate(${width / 2}, ${height / 2})`}>
							{arcs.map((arc) => (
								<PieArc
									key={`arc-${arc.data.label}-${arc.data.value}-${arc.startAngle.toFixed(
										6,
									)}`}
									slice={arc.data}
									arcPath={arcPath(arc) || ''}
									centroid={arcPath.centroid(arc)}
									startAngle={arc.startAngle}
									endAngle={arc.endAngle}
									radius={radius}
									totalValue={totalValue}
									yAxisUnit={yAxisUnit}
									decimalPrecision={decimalPrecision}
									labelColor={labelColor}
									fill={getFillColor(arc.data.color, activeColor)}
									onHover={handleSliceHover}
									onLeave={handleSliceLeave}
									onClick={handleSliceClick}
								/>
							))}
							<PieCenterLabel
								total={totalValue}
								yAxisUnit={yAxisUnit}
								decimalPrecision={decimalPrecision}
								radius={radius}
								innerRadius={innerRadius}
								color={labelColor}
							/>
						</g>
					</svg>
				)}
				{tooltipOpen && tooltipData && (
					<PortalTooltip
						containerBounds={containerBounds}
						top={tooltipTop}
						left={tooltipLeft}
						className={styles.pieChartTooltip}
						data-pie-tooltip=""
						data-testid="pie-tooltip"
					>
						<PieTooltipContent
							id={id ?? ''}
							data={tooltipData}
							isPinned={isPinned}
							canDrilldown={!!onSliceClick}
							onMemberClick={handleMemberClick}
							onUnpin={unpin}
						/>
					</PortalTooltip>
				)}
			</div>
			<div
				className={cx(styles.pieChartLegend, {
					[styles.pieChartLegendRight]: isRightLegend,
				})}
				style={{
					width: legendWidth,
					height: legendHeight,
				}}
			>
				{legend}
			</div>
		</div>
	);
}
