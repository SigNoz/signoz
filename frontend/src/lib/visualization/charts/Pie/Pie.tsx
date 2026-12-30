import { useCallback, useMemo, useRef } from 'react';
import { Color } from '@signozhq/design-tokens';
import { Group } from '@visx/group';
import { Pie as VisxPie } from '@visx/shape';
import { useTooltipInPortal } from '@visx/tooltip';
import cx from 'classnames';
import { getYAxisFormattedValue } from 'lib/visualization/format/valueFormat';
import { useResizeObserver } from 'hooks/useDimensions';
import Legend from 'lib/uPlotV2/components/Legend/Legend';
import { LegendPosition } from 'lib/uPlotV2/components/types';

import { PieChartProps, PieSlice } from 'lib/visualization/charts/types';
import { calculateChartDimensions } from 'lib/visualization/charts/utils';

import PieArc from 'lib/visualization/charts/Pie/components/PieArc/PieArc';
import PieCenterLabel from 'lib/visualization/charts/Pie/components/PieCenterLabel/PieCenterLabel';
import PieTooltipContent from 'lib/visualization/charts/Pie/components/PieTooltip/PieTooltipContent';
import styles from 'lib/visualization/charts/Pie/Pie.module.scss';
import { usePieSlices } from 'lib/visualization/charts/Pie/hooks/usePieSlices';
import { usePieTooltip } from 'lib/visualization/charts/Pie/hooks/usePieTooltip';
import { getFillColor } from 'lib/visualization/charts/Pie/utils/colors';
import { getDonutGeometry } from 'lib/visualization/charts/Pie/utils/geometry';
import { compareSlices } from 'lib/visualization/charts/Pie/utils/slices';

/**
 * Donut chart rendered with @visx. Splits its area into chart + legend with the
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
	hasActions,
	tooltipActions,
	'data-testid': testId,
}: PieChartProps): JSX.Element {
	const {
		labels,
		legendItems,
		visibleData,
		focusedSeriesIndex,
		focusedColor,
		setFocusedKey,
		onLegendAction,
	} = usePieSlices({ data, isDarkMode, id });

	const { containerRef, TooltipInPortal } = useTooltipInPortal({
		scroll: true,
		detectBounds: true,
	});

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

	const isClickable = !!onSliceClick || !!tooltipActions;
	const canDrilldown = useCallback(
		(slice: PieSlice): boolean => isClickable && (hasActions?.(slice) ?? true),
		[isClickable, hasActions],
	);

	const {
		tooltipOpen,
		tooltipTop,
		tooltipLeft,
		tooltipData,
		isPinned,
		pinnedSlice,
		unpin,
		onPressInside,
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
		canDrilldown,
		pinsOnClick: !!tooltipActions,
	});

	const labelColor = isDarkMode ? Color.BG_VANILLA_100 : Color.BG_INK_400;
	const hoveredColor = tooltipOpen ? tooltipData?.slice.color : undefined;
	const activeColor = hoveredColor ?? focusedColor;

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
					<svg
						width={width}
						height={height}
						ref={containerRef}
						className={cx({ [styles.inert]: isPinned })}
					>
						<Group top={height / 2} left={width / 2}>
							<VisxPie
								data={visibleData}
								pieValue={(slice: PieSlice): number => slice.value}
								pieSort={compareSlices}
								outerRadius={radius}
								innerRadius={innerRadius}
								padAngle={0.01}
								cornerRadius={3}
								width={size}
								height={size}
							>
								{(pie): JSX.Element[] =>
									pie.arcs.map((arc) => (
										<PieArc
											key={`arc-${arc.data.label}-${arc.data.value}-${arc.startAngle.toFixed(
												6,
											)}`}
											slice={arc.data}
											arcPath={pie.path(arc) || ''}
											centroid={pie.path.centroid(arc)}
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
									))
								}
							</VisxPie>
							<PieCenterLabel
								total={totalValue}
								yAxisUnit={yAxisUnit}
								decimalPrecision={decimalPrecision}
								radius={radius}
								innerRadius={innerRadius}
								color={labelColor}
							/>
						</Group>
					</svg>
				)}
				{tooltipOpen && tooltipData && (
					<TooltipInPortal
						top={tooltipTop}
						left={tooltipLeft}
						className={styles.pieChartTooltip}
						unstyled
						applyPositionStyle
						style={{ pointerEvents: isPinned ? 'auto' : 'none' }}
						data-pie-tooltip=""
						data-testid="pie-tooltip"
					>
						<div onPointerDownCapture={onPressInside}>
							<PieTooltipContent
								data={tooltipData}
								isPinned={isPinned}
								canDrilldown={tooltipData.canDrilldown}
								onMemberClick={handleMemberClick}
								actions={
									pinnedSlice && !pinnedSlice.groupedMembers && tooltipActions
										? tooltipActions(pinnedSlice, unpin)
										: undefined
								}
							/>
						</div>
					</TooltipInPortal>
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
