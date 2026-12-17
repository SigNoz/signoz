import {
	useCallback,
	useEffect,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
} from 'react';
import ChartWrapper from 'lib/visualization/charts/ChartWrapper/ChartWrapper';
import ColorBar from 'lib/uPlotV2/components/ColorBar/ColorBar';
import Legend from 'lib/uPlotV2/components/Legend/Legend';
import HeatmapTooltip from 'lib/uPlotV2/components/Tooltip/components/HeatmapTooltip/HeatmapTooltip';
import {
	LegendPosition,
	TooltipRenderArgs,
} from 'lib/uPlotV2/components/types';
import {
	createColorRampResolver,
	DEFAULT_COLOR_RAMP_OPTIONS,
	getRampBottom,
	resolveColorDomain,
	resolveExtremeColor,
} from 'lib/visualization/colorRamp/colorScale';
import type { LegendItem } from 'lib/uPlotV2/config/types';
import {
	cropHeatmapYAxis,
	resolveHeatmapYAxis,
} from 'lib/uPlotV2/plugins/HeatmapPlugin/geometry';
import { resolveHeatmapGrid } from 'lib/uPlotV2/plugins/HeatmapPlugin/grid';
import {
	HeatmapAxisScale,
	HeatmapCell,
} from 'lib/uPlotV2/plugins/HeatmapPlugin/types';
import { ChartClickData } from 'lib/uPlotV2/plugins/TooltipPlugin/types';

import { HeatmapChartProps } from 'lib/visualization/charts/types';
import type { LegendLayout } from 'lib/visualization/layout/ChartLayout/ChartLayout';
import {
	useStableCallback,
	useStableChartConfig,
} from 'lib/uPlotV2/hooks/useStableChartConfig';
import { useLegendVisibility } from 'lib/visualization/hooks/useLegendVisibility';
import {
	buildHeatmapConfig,
	hasMissingCells,
	prepareHeatmapChartData,
	resolveBoundaryPrecision,
	resolveGroupOrder,
} from './utils';

/** Vertical space the colour bar takes out of the container. */
const COLOR_BAR_HEIGHT = 28;

/** Row, column and count together: a refetch changes what the cell under a
 *  stationary cursor means, while the row and column stay put. */
function isSameCell(a: HeatmapCell | null, b: HeatmapCell | null): boolean {
	if (a === null || b === null) {
		return a === b;
	}
	return a.row === b.row && a.column === b.column && a.count === b.count;
}

/**
 * Columns are time slices, rows are bucket ranges, cell colour is the observation
 * count — so a distribution can be watched changing shape instead of collapsing to
 * percentile lines. Drawn on canvas (see `createHeatmapHooks`): a 40 × 240 grid is
 * ~9,600 cells, far past what per-cell DOM carries.
 */
export default function Heatmap(props: HeatmapChartProps): JSX.Element {
	const {
		id,
		buckets,
		step,
		series,
		width,
		height,
		isDarkMode,
		axisScale = HeatmapAxisScale.Auto,
		yAxisUnit,
		decimalPrecision,
		timezone,
		bucketLabel,
		showVisualMap = true,
		showLegend = true,
		legendPosition = LegendPosition.BOTTOM,
		dimOnHover = true,
		showTooltip = true,
		canPinTooltip = false,
		pinKey,
		seriesColor,
		minTimeScale,
		maxTimeScale,
		onDragSelect,
		onCellClick,
		renderTooltipFooter,
		tooltipPortalRoot,
		layoutChildren,
		'data-testid': testId,
	} = props;

	const [hoveredCell, setHoveredCell] = useState<HeatmapCell | null>(null);
	const hoveredCellRef = useRef<HeatmapCell | null>(null);
	const hoverFrameRef = useRef<number | null>(null);
	const onCellClickRef = useRef(onCellClick);
	onCellClickRef.current = onCellClick;

	const groups = useMemo(() => resolveGroupOrder(series), [series]);

	const colors = useMemo(
		() => ({ ...DEFAULT_COLOR_RAMP_OPTIONS, ...props.colors }),
		[props.colors],
	);

	// The opacity fill no longer follows a group colour: with several groups enabled
	// at once there is no single one to follow.
	const resolvedSeriesColor = seriesColor ?? DEFAULT_COLOR_RAMP_OPTIONS.fill;

	// Opacity mode keeps the solid fill; a partially transparent marker is hard to
	// read against the panel.
	const extremeColor = resolveExtremeColor({
		options: colors,
		isDarkMode,
		seriesColor: resolvedSeriesColor,
	});

	const {
		visibleKeys: visibleGroups,
		focusedSeriesIndex,
		onLegendAction,
	} = useLegendVisibility({ keys: groups, indexOffset: 1, id });

	const grid = useMemo(
		() => resolveHeatmapGrid({ buckets, step, series, visibleGroups }),
		[buckets, step, series, visibleGroups],
	);

	const yAxis = useMemo(
		() =>
			cropHeatmapYAxis(resolveHeatmapYAxis(grid.bounds, axisScale), grid.counts),
		[grid.bounds, grid.counts, axisScale],
	);

	// The axis, the series labels and the tooltip all name rows by their boundaries,
	// so they share one precision.
	const boundaryPrecision = useMemo(
		() => resolveBoundaryPrecision({ yAxis, yAxisUnit, decimalPrecision }),
		[yAxis, yAxisUnit, decimalPrecision],
	);

	const hasGrid = yAxis.rows.length > 0 && grid.timestamps.length > 0;

	const data = useMemo(
		() =>
			hasGrid
				? prepareHeatmapChartData(grid, yAxis.rows.length)
				: ([[]] as unknown as ReturnType<typeof prepareHeatmapChartData>),
		[grid, yAxis.rows.length, hasGrid],
	);

	const colorResolver = useMemo(
		() =>
			createColorRampResolver({
				options: colors,
				domain: resolveColorDomain(colors, grid.counts),
				isDarkMode,
				seriesColor: resolvedSeriesColor,
			}),
		[colors, grid.counts, isDarkMode, resolvedSeriesColor],
	);

	// Stable: the renderer captures it at config-build time, so a new identity would
	// recreate the plot on every hover.
	//
	// The plot reports the cell from inside its own render path, which React can be
	// driving — a resize or a data swap runs the plot's hooks during a commit, and a
	// rebuilt plot re-reports the cell the cursor is still sitting on. Committing to
	// state there nests an update inside the commit that caused it, so the two feed
	// each other until React gives up at its depth limit. The frame takes the update
	// out of that chain; the equality check drops a report that carries nothing new.
	const handleHoverChange = useCallback((cell: HeatmapCell | null): void => {
		hoveredCellRef.current = cell;
		if (hoverFrameRef.current !== null) {
			return;
		}
		hoverFrameRef.current = requestAnimationFrame(() => {
			hoverFrameRef.current = null;
			setHoveredCell((previous) =>
				isSameCell(previous, hoveredCellRef.current)
					? previous
					: hoveredCellRef.current,
			);
		});
	}, []);

	useEffect(
		() => (): void => {
			if (hoverFrameRef.current !== null) {
				cancelAnimationFrame(hoverFrameRef.current);
			}
		},
		[],
	);

	const stableDragSelect = useStableCallback(onDragSelect);

	// One builder per grid structure (rows, column width, colours, formatting): a
	// refresh over the same buckets reaches the live plot through setData, which the
	// draw hooks read from, instead of rebuilding it. The window follows below.
	const config = useStableChartConfig(
		() =>
			buildHeatmapConfig({
				id,
				grid,
				yAxis,
				colors,
				isDarkMode,
				seriesColor: resolvedSeriesColor,
				dimOnHover,
				onHoverChange: handleHoverChange,
				yAxisUnit,
				decimalPrecision: boundaryPrecision,
				timezone,
				minTimeScale,
				maxTimeScale,
				onDragSelect: stableDragSelect,
			}),
		{
			id,
			// `toBucketValue` is a function, so compare the axis by its data.
			yAxis: {
				rows: yAxis.rows,
				edges: yAxis.edges,
				splits: yAxis.splits,
				overflowSplit: yAxis.overflowSplit,
				min: yAxis.min,
				max: yAxis.max,
			},
			axisScale,
			step: grid.step,
			colors,
			isDarkMode,
			resolvedSeriesColor,
			dimOnHover,
			yAxisUnit,
			boundaryPrecision,
			timezone,
			hasDragSelect: !!stableDragSelect,
		},
	);

	// The fetched window, falling back to the grid's own extent as the builder does.
	const firstTimestamp = grid.timestamps[0] ?? 0;
	const lastTimestamp = grid.timestamps[grid.timestamps.length - 1] ?? 0;
	const windowMin = minTimeScale ?? firstTimestamp;
	const windowMax = maxTimeScale ?? lastTimestamp + grid.step;
	useLayoutEffect(() => {
		config.updateLiveState({ timeRange: { min: windowMin, max: windowMax } });
	}, [config, windowMin, windowMax]);

	const legendItems = useMemo<LegendItem[]>(
		() =>
			groups.map((group, index) => ({
				// +1 mirrors uPlot's 1-based data series, so the shared legend's index
				// handling is identical across charts.
				seriesIndex: index + 1,
				label: group,
				// Colour means count here, so a marker names its group rather than keying
				// a colour — every one of them takes the top of the ramp.
				color: extremeColor,
				show: visibleGroups.includes(group),
			})),
		[groups, visibleGroups, extremeColor],
	);

	const renderTooltip = useCallback(
		(args: TooltipRenderArgs): React.ReactNode => (
			<HeatmapTooltip
				{...args}
				id={id}
				yAxis={yAxis}
				step={grid.step}
				series={series}
				visibleGroups={visibleGroups}
				groupColor={extremeColor}
				yAxisUnit={yAxisUnit}
				decimalPrecision={boundaryPrecision}
				timezone={timezone}
				bucketLabel={bucketLabel}
				canPinTooltip={canPinTooltip}
				renderTooltipFooter={renderTooltipFooter}
			/>
		),
		[
			id,
			yAxis,
			grid.step,
			series,
			visibleGroups,
			extremeColor,
			yAxisUnit,
			boundaryPrecision,
			timezone,
			bucketLabel,
			canPinTooltip,
			renderTooltipFooter,
		],
	);

	const handleClick = useCallback((clickData: ChartClickData): void => {
		if (hoveredCellRef.current) {
			onCellClickRef.current?.(hoveredCellRef.current, clickData);
		}
	}, []);

	const groupLegend = useCallback(
		({ averageLegendWidth, showSearch }: LegendLayout): React.ReactNode => (
			<Legend
				items={legendItems}
				position={legendPosition}
				averageLegendWidth={averageLegendWidth}
				showSearch={showSearch}
				itemLabel="groups"
				focusedSeriesIndex={focusedSeriesIndex}
				onAction={onLegendAction}
			/>
		),
		[legendItems, legendPosition, focusedSeriesIndex, onLegendAction],
	);

	const visualMap = useMemo(() => {
		if (!showVisualMap || !hasGrid) {
			return null;
		}
		return (
			<ColorBar
				label="count"
				ramp={colorResolver.ramp}
				minLabel={getRampBottom(
					colorResolver.domain,
					colors.scale,
				).toLocaleString()}
				maxLabel={colorResolver.domain.max.toLocaleString()}
				markerPosition={colorResolver.positionOf(hoveredCell?.count ?? null)}
				showNoDataKey={hasMissingCells(grid.counts)}
			/>
		);
	}, [
		showVisualMap,
		hasGrid,
		colorResolver,
		colors.scale,
		hoveredCell,
		grid.counts,
	]);

	return (
		<ChartWrapper
			config={config}
			data={data}
			width={width}
			height={
				showVisualMap && hasGrid ? Math.max(0, height - COLOR_BAR_HEIGHT) : height
			}
			legendConfig={{ position: legendPosition }}
			showLegend={showLegend}
			customLegend={groupLegend}
			legendLabels={groups}
			showTooltip={showTooltip}
			canPinTooltip={canPinTooltip}
			pinKey={pinKey}
			onClick={onCellClick ? handleClick : undefined}
			yAxisUnit={yAxisUnit}
			decimalPrecision={decimalPrecision}
			customTooltip={renderTooltip}
			renderTooltipFooter={renderTooltipFooter}
			tooltipPortalRoot={tooltipPortalRoot}
			contentFooter={visualMap}
			layoutChildren={layoutChildren}
			data-testid={testId}
		/>
	);
}
