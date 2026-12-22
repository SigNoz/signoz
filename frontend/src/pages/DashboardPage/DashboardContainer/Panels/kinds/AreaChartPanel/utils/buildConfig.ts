import type { DashboardtypesAreaChartPanelSpecDTO } from 'api/generated/services/sigNoz.schemas';
import {
	buildBaseConfig,
	minStepInterval,
	type TimeAxisChromeArgs,
} from 'pages/DashboardPage/DashboardContainer/Panels/utils/baseConfigBuilder';
import {
	buildSeriesScaleKeys,
	resolveAxes,
	type ResolvedAxis,
	resolveSeriesScaleKey,
	secondaryScaleKey,
} from 'pages/DashboardPage/DashboardContainer/Panels/utils/axes/resolveAxes';
import {
	resolveAreaFillMode,
	resolveLineInterpolation,
	resolveLineStyle,
	resolveSpanGaps,
	resolveStackMode,
} from 'pages/DashboardPage/DashboardContainer/Panels/utils/chartAppearance/resolvers';
import { resolveSeriesLabelV5 } from 'pages/DashboardPage/DashboardContainer/Panels/utils/resolveSeriesLabel';
import type { PanelSeries } from 'pages/DashboardPage/DashboardContainer/queryV5/types';
import {
	getPartialTimestamps,
	hasSingleVisiblePoint,
	toClickPluginPayload,
} from 'pages/DashboardPage/DashboardContainer/queryV5/uplotData';
import getLabelName from 'lib/getLabelName';
import { DrawStyle } from 'lib/uPlotV2/config/types';
import { UPlotConfigBuilder } from 'lib/uPlotV2/config/UPlotConfigBuilder';
import type { BuilderQuery } from 'types/api/v5/queryRange';

const DEFAULT_POINT_SIZE = 5;

export interface BuildAreaChartConfigArgs extends TimeAxisChromeArgs {
	spec: DashboardtypesAreaChartPanelSpecDTO;
	/** Flat list of builder queries (see `getBuilderQueries`); powers per-query legend resolution. */
	builderQueries: BuilderQuery[];
	/** Flattened V5 series (see `flattenTimeSeries`). */
	series: PanelSeries[];
}

/**
 * Builds a `UPlotConfigBuilder` for an Area panel: shared scaffolding plus one filled
 * series per result. The primary axis's stacking is declared on the chart component,
 * which hands it to the builder; each secondary axis stacks in its own mode.
 */
export function buildAreaChartConfig({
	panelId,
	spec,
	builderQueries,
	series,
	stepIntervals,
	isDarkMode,
	timezone,
	panelMode,
	onDragSelect,
	onClick,
	minTimeScale,
	maxTimeScale,
}: BuildAreaChartConfigArgs): UPlotConfigBuilder {
	const seriesScaleKeys = buildSeriesScaleKeys(spec.axes);
	const scaleKeyOfSeries = series.map((s) =>
		resolveSeriesScaleKey(s, builderQueries, seriesScaleKeys),
	);
	const axes = resolveAxes({
		axes: spec.axes,
		unit: spec.formatting?.unit,
		decimalPrecision: spec.formatting?.decimalPrecision,
		thresholds: spec.thresholds,
		usedScaleKeys: new Set(scaleKeyOfSeries),
	});
	const builder = buildBaseConfig({
		panelId,
		isTimeAxis: true,
		isDarkMode,
		timezone,
		panelMode,
		axes,
		stepIntervals,
		clickPayload: toClickPluginPayload(series),
		minTimeScale,
		maxTimeScale,
		onDragSelect,
		onClick,
	});
	(spec.axes?.secondary ?? []).forEach((axis) => {
		builder.setStackMode(
			resolveStackMode(axis.stack),
			secondaryScaleKey(axis.id),
		);
	});

	addSeries({
		builder,
		spec,
		axes,
		scaleKeyOfSeries,
		builderQueries,
		series,
		stepIntervals,
		isDarkMode,
	});

	return builder;
}

interface AddSeriesArgs {
	builder: UPlotConfigBuilder;
	spec: DashboardtypesAreaChartPanelSpecDTO;
	axes: ResolvedAxis[];
	/** Each entry's scale key, aligned with `series`. */
	scaleKeyOfSeries: string[];
	builderQueries: BuilderQuery[];
	series: PanelSeries[];
	/** Per-query step intervals (seconds); floor for a numeric spanGaps threshold. */
	stepIntervals?: Record<string, number>;
	isDarkMode: boolean;
}

/**
 * Adds one filled uPlot series per flattened V5 series; mutates the builder in place.
 * Order must match `prepareAlignedData` — both iterate the same flat list.
 */
function addSeries({
	builder,
	spec,
	axes,
	scaleKeyOfSeries,
	builderQueries,
	series,
	stepIntervals,
	isDarkMode,
}: AddSeriesArgs): void {
	const chartAppearance = spec.chartAppearance;
	const appearanceByScale = new Map(
		axes.map((axis) => [axis.scaleKey, axis.appearance]),
	);
	// `customColors` is nullable on the spec; coerce so `addSeries` always gets
	// a defined record (it dereferences keys without a guard).
	const colorMapping = spec.legend?.customColors ?? {};
	const resolvedSpanGaps = chartAppearance?.spanGaps
		? resolveSpanGaps(chartAppearance.spanGaps)
		: true;
	// A numeric spanGaps is a max-gap threshold (seconds); floor it at the step interval so a
	// sub-step value doesn't break the line at every normal point. Boolean `true` passes through.
	const minStep = stepIntervals ? minStepInterval(stepIntervals) : undefined;
	const spanGaps =
		typeof resolvedSpanGaps === 'number' && minStep !== undefined
			? Math.max(minStep, resolvedSpanGaps)
			: resolvedSpanGaps;

	const fillMode = resolveAreaFillMode(chartAppearance?.fillMode);
	// Null and undefined both mean "kind default", which the chart layer resolves.
	const fillOpacity = chartAppearance?.fillOpacity ?? undefined;

	series.forEach((s, index) => {
		const hasSingleValidPoint = hasSingleVisiblePoint(s.values);
		const baseLabel = getLabelName(s.labels, s.queryName, s.legend);
		const label = resolveSeriesLabelV5(s, builderQueries, baseLabel);
		const scaleKey = scaleKeyOfSeries[index];
		const axisAppearance = appearanceByScale.get(scaleKey);

		builder.addSeries({
			scaleKey,
			// A single visible point can't be drawn as a line — degrade to points
			// so the user still sees the datum (matches V1 behavior).
			drawStyle: hasSingleValidPoint ? DrawStyle.Points : DrawStyle.Line,
			label,
			colorMapping,
			spanGaps,
			lineStyle: resolveLineStyle(
				axisAppearance?.lineStyle ?? chartAppearance?.lineStyle,
			),
			lineInterpolation: resolveLineInterpolation(
				axisAppearance?.lineInterpolation ?? chartAppearance?.lineInterpolation,
			),
			showPoints: chartAppearance?.showPoints || hasSingleValidPoint,
			pointSize: DEFAULT_POINT_SIZE,
			fillMode,
			fillOpacity,
			isDarkMode,
			metric: s.labels,
			partialTimestamps: getPartialTimestamps(s.values),
		});
	});
}
