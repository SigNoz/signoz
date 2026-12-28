import uPlot from 'uplot';
import { Timezone } from 'components/CustomTimePicker/timezoneUtils';
import { PrecisionOption } from 'lib/visualization/format/precision';
import {
	LegendConfig,
	LegendPosition,
	TooltipRenderArgs,
} from 'lib/uPlotV2/components/types';
import { UPlotConfigBuilder } from 'lib/uPlotV2/config/UPlotConfigBuilder';
import type { LegendLayout } from 'lib/visualization/layout/ChartLayout/ChartLayout';
import type {
	HeatmapAxisScale,
	HeatmapCell,
	HeatmapSeries,
} from 'lib/uPlotV2/plugins/HeatmapPlugin/types';
import type {
	ScatterChannels,
	ScatterPointLabel,
} from 'lib/uPlotV2/plugins/ScatterPlugin/types';
import type { ColorRampOptions } from 'lib/visualization/colorRamp/types';
import {
	DashboardCursorSync,
	SyncTooltipFilterMode,
} from 'lib/uPlotV2/interaction/types';
import { ChartClickData } from 'lib/uPlotV2/plugins/TooltipPlugin/types';
import { BaseAutocompleteData } from 'types/api/queryBuilder/queryAutocompleteResponse';
import type { StackMode } from 'lib/uPlotV2/config/types';
import type {
	DistributionBarClick,
	DistributionSeries,
	DistributionYScale,
} from 'lib/visualization/charts/Distribution/types';

interface BaseChartProps {
	width: number;
	height: number;
	showTooltip?: boolean;
	showLegend?: boolean;
	canPinTooltip?: boolean;
	/** Called when the user clicks the uPlot overlay. Receives resolved click data. */
	onClick?: (clickData: ChartClickData) => void;
	/** Called with the point when the tooltip pins, and with null when it unpins or unmounts. */
	onPinChange?: (clickData: ChartClickData | null) => void;
	yAxisUnit?: string;
	decimalPrecision?: PrecisionOption;
	/** What a click does, shown in the tooltip footer while unpinned. */
	tooltipHint?: string;
	/** Rendered under the rows of a pinned tooltip, live, for the click the pin froze. */
	tooltipActions?: (
		click: ChartClickData,
		dismiss: () => void,
	) => React.ReactNode;
	customTooltip?: (props: TooltipRenderArgs) => React.ReactNode;
	tooltipPortalRoot?: HTMLElement | null;
	/** Replaces the config-driven legend, for charts whose legend lists something
	 *  other than uPlot series — heatmap groups, where the series are bucket rows. */
	customLegend?: (layout: LegendLayout) => React.ReactNode;
	/** Measured against for the chart/legend split. Pair with `customLegend`. */
	legendLabels?: string[];
	/** Rendered under the plot but above the legend, inside the chart column. */
	contentFooter?: React.ReactNode;
	'data-testid'?: string;
}
interface UPlotBasedChartProps {
	config: UPlotConfigBuilder;
	data: uPlot.AlignedData;
	legendConfig: LegendConfig;
	syncMode?: DashboardCursorSync;
	syncKey?: string;
	syncFilterMode?: SyncTooltipFilterMode;
	plotRef?: (plot: uPlot | null) => void;
	onDestroy?: (plot: uPlot) => void;
	children?: React.ReactNode;
	layoutChildren?: React.ReactNode;
}

interface UPlotChartDataProps {
	yAxisUnit?: string;
	decimalPrecision?: PrecisionOption;
	groupByPerQuery?: Record<string, BaseAutocompleteData[]>;
}

/** Everything the shared uPlot shell consumes; each chart's props narrow it. */
export interface ChartWrapperProps
	extends BaseChartProps, UPlotBasedChartProps, UPlotChartDataProps {}

export interface TimeSeriesChartProps extends ChartWrapperProps {
	timezone?: Timezone;
	/** How series compose. Defaults to `none`, which draws them independently. */
	stack?: StackMode;
}

export interface BarChartProps extends ChartWrapperProps {
	timezone?: Timezone;
	/** How series compose. Defaults to `none`, which draws them independently. */
	stack?: StackMode;
}

export interface HistogramChartProps extends ChartWrapperProps {
	isQueriesMerged?: boolean;
}

/** The dot a click landed on; `seriesIndex` is uPlot's, so the first series is 1. */
export interface ScatterPointClick {
	seriesIndex: number;
	dataIndex: number;
	color: string;
	/** Viewport coordinates of the click. */
	coordinates: { x: number; y: number };
}

/** `data` is mode-2 (`prepareScatterChartData`); `config` comes from `buildScatterConfig`. */
export interface ScatterChartProps extends Omit<
	ChartWrapperProps,
	'tooltipActions'
> {
	channels: ScatterChannels;
	/** Rendered under the rows of a pinned tooltip, live, for the dot the pin froze. */
	tooltipActions?: (
		click: ScatterPointClick,
		dismiss: () => void,
	) => React.ReactNode;
	resolvePointGroupValues?: (
		seriesIndex: number,
		dataIndex: number,
	) => ScatterPointLabel[];
	/** Fires for a click on a dot; a click on empty plot space fires nothing. */
	onPointClick?: (click: ScatterPointClick) => void;
}

/**
 * Data arrives as the query response carries it — bucket bounds plus one series per
 * group — and the chart pivots and sums it, so no caller has to get the transpose
 * or the combined view right. It builds its own `UPlotConfigBuilder` too, since the
 * y axis *is* the bucket axis and `buckets` fully determines it.
 *
 * `buckets`, `series` and `colors` must be referentially stable: a new identity
 * rebuilds the config, which recreates the plot.
 */
export interface HeatmapChartProps {
	/** Widget id; the group selection persists under it. */
	id: string;
	/** Ascending. N boundaries describe N+1 rows. */
	buckets: number[];
	/** The *effective* step the server used (`meta.stepIntervals[queryName]`), not
	 *  the requested one. Cannot be inferred: the last column has no successor. */
	step: number;
	/** One entry per group; a query without grouping yields one series. */
	series: HeatmapSeries[];
	width: number;
	height: number;
	isDarkMode: boolean;
	/** Overrides on top of `DEFAULT_COLOR_RAMP_OPTIONS`. */
	colors?: Partial<ColorRampOptions>;
	/** Default auto: the boundaries pick between log, symmetric log and
	 *  linear. */
	axisScale?: HeatmapAxisScale;
	/** Unit of the bucket boundaries; counts are always plain numbers. */
	yAxisUnit?: string;
	decimalPrecision?: PrecisionOption;
	timezone?: Timezone;
	/** What the bucket axis measures, shown in the tooltip header, e.g. `Traces · duration_nano`. */
	bucketLabel?: string;
	/** Colour bar below the grid. Default true. */
	showVisualMap?: boolean;
	/** Default true; hidden anyway when there is only one group. The label isolates
	 *  one, the marker excludes one. */
	showLegend?: boolean;
	legendPosition?: LegendPosition;
	/** Default true. */
	dimOnHover?: boolean;
	showTooltip?: boolean;
	canPinTooltip?: boolean;
	/** Called with the point when the tooltip pins, and with null when it unpins or unmounts. */
	onPinChange?: (clickData: ChartClickData | null) => void;
	/** Overrides the opacity-mode fill, which otherwise follows the selected
	 *  group's legend colour so the grid matches the swatch that was clicked. */
	seriesColor?: string;
	/** Query window, in seconds. Falls back to the data's own extent. */
	minTimeScale?: number;
	maxTimeScale?: number;
	onDragSelect?: (startTime: number, endTime: number) => void;
	onCellClick?: (cell: HeatmapCell, clickData: ChartClickData) => void;
	/** What a click does, shown in the tooltip footer while unpinned. */
	tooltipHint?: string;
	tooltipPortalRoot?: HTMLElement | null;
	layoutChildren?: React.ReactNode;
	'data-testid'?: string;
}

/**
 * Whole-range bucket counts, one series per group, drawn as bars whose widths follow
 * the bucket bounds. Builds its own config, since `buckets` fully determines the x
 * axis. `buckets` and `series` must be referentially stable: a new identity rebuilds
 * the plot.
 */
export interface DistributionChartProps {
	/** Widget id; the group selection persists under it. */
	id: string;
	/** Ascending. N boundaries describe N+1 buckets, the last one overflow. */
	buckets: number[];
	series: DistributionSeries[];
	width: number;
	height: number;
	isDarkMode: boolean;
	/** Buckets wholly below it are hidden. */
	xMin?: number;
	/** Buckets wholly above it are hidden; unset crops trailing empty buckets. */
	xMax?: number;
	/** Default linear. Ignored under `percent`, whose axis is a share. */
	yScale?: DistributionYScale;
	/** Default normal. `none` draws the groups side by side. */
	stack?: StackMode;
	/** Unit of the bucket bounds; counts are always plain numbers. */
	xAxisUnit?: string;
	decimalPrecision?: PrecisionOption;
	/** Hex colours keyed by group label, overriding the automatic palette. */
	customColors?: Record<string, string>;
	/** 0–100. Marked across the plot, over the visible groups combined. */
	percentiles?: readonly number[];
	/** Fires for a click on a group's bar; not on Other or empty space. */
	onBarClick?: (click: DistributionBarClick) => void;
	/** Rendered under the rows of a pinned tooltip, live, for the bar the pin froze. */
	tooltipActions?: (
		click: DistributionBarClick,
		dismiss: () => void,
	) => React.ReactNode;
	showLegend?: boolean;
	legendPosition?: LegendPosition;
	showTooltip?: boolean;
	canPinTooltip?: boolean;
	/** Called with the point when the tooltip pins, and with null when it unpins or unmounts. */
	onPinChange?: (clickData: ChartClickData | null) => void;
	/** What a click does, shown in the tooltip footer while unpinned. */
	tooltipHint?: string;
	tooltipPortalRoot?: HTMLElement | null;
	layoutChildren?: React.ReactNode;
	'data-testid'?: string;
}

/**
 * One resolved pie/donut slice: a display label, its (already parsed) positive
 * numeric value, and the colour used for the arc + legend swatch.
 */
export interface PieSlice {
	label: string;
	value: number;
	color: string;
	/** Source query of the slice's value column — the drill-down target (present for V2 panels). */
	queryName?: string;
	/** Group-by key→value of the slice's source row, used to build drill-down filters. */
	labels?: Record<string, string>;
	/** Slices folded into this one, largest first. Present only on the "Other" slice. */
	groupedMembers?: PieSlice[];
}

/**
 * Props for the Pie chart. Unlike the others above, Pie is NOT uPlot-based
 * (it renders with @visx), so it deliberately does not extend BaseChartProps /
 * UPlotBasedChartProps — it takes pre-resolved slices and self-measures its
 * draw area rather than receiving a uPlot config + aligned data.
 */
export interface PieChartProps {
	data: PieSlice[];
	yAxisUnit?: string;
	decimalPrecision?: PrecisionOption;
	isDarkMode: boolean;
	/** Legend placement. Drives the chart-vs-legend layout. Default BOTTOM. */
	position?: LegendPosition;
	/**
	 * Widget id used to persist per-slice hide/unhide state to localStorage
	 * (shared GRAPH_VISIBILITY_STATES, keyed by label). Omit to disable persistence.
	 */
	id?: string;
	/**
	 * Fired when a slice is clicked, with the viewport point to anchor the drill-down popover:
	 * the cursor for an arc, the pinned tooltip's corner for a grouped slice's member.
	 */
	onSliceClick?: (slice: PieSlice, anchor: { x: number; y: number }) => void;
	/** Whether a slice has actions; one without takes no click. Every slice has them by default. */
	hasActions?: (slice: PieSlice) => boolean;
	/** Pins the tooltip on a slice click and renders this under it, live. */
	tooltipActions?: (slice: PieSlice, dismiss: () => void) => React.ReactNode;
	'data-testid'?: string;
}

/** A uPlot series enriched with the aggregates the legend table shows. */
export type ExtendedChartDataset = uPlot.Series & {
	show: boolean;
	sum: number;
	avg: number;
	min: number;
	max: number;
	index: number;
};
