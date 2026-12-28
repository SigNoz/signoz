import type { DashboardtypesAreaChartPanelSpecDTO } from 'api/generated/services/sigNoz.schemas';
import {
	buildBaseConfig,
	minStepInterval,
	type TimeAxisChromeArgs,
} from 'pages/DashboardPage/DashboardContainer/Panels/utils/baseConfigBuilder';
import { resolveSeriesColumnKey } from 'pages/DashboardPage/DashboardContainer/Panels/utils/axes/resolveAxes';
import { resolvePanelAxes } from 'pages/DashboardPage/DashboardContainer/Panels/utils/axes/resolvePanelAxes';
import {
	resolveStackedScaleKeys,
	setSecondaryStackModes,
} from 'pages/DashboardPage/DashboardContainer/Panels/utils/axes/stackModes';
import {
	resolveAreaFillMode,
	resolveLineInterpolation,
	resolveLineStyle,
	resolveSeriesSpanGaps,
} from 'pages/DashboardPage/DashboardContainer/Panels/utils/chartAppearance/resolvers';
import { resolveSeriesAppearance } from 'pages/DashboardPage/DashboardContainer/Panels/utils/chartAppearance/resolveSeriesAppearance';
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
	const { axes, scaleKeyOfSeries } = resolvePanelAxes({
		spec,
		series,
		builderQueries,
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
	setSecondaryStackModes(builder, spec.axes);

	addSeries({
		builder,
		spec,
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
	scaleKeyOfSeries,
	builderQueries,
	series,
	stepIntervals,
	isDarkMode,
}: AddSeriesArgs): void {
	// `customColors` is nullable on the spec; coerce so `addSeries` always gets
	// a defined record (it dereferences keys without a guard).
	const colorMapping = spec.legend?.customColors ?? {};
	const minStep = stepIntervals ? minStepInterval(stepIntervals) : undefined;
	const stackedScaleKeys = resolveStackedScaleKeys(
		spec.visualization?.stack,
		spec.axes,
	);

	series.forEach((s, index) => {
		const hasSingleValidPoint = hasSingleVisiblePoint(s.values);
		const baseLabel = getLabelName(s.labels, s.queryName, s.legend);
		const label = resolveSeriesLabelV5(s, builderQueries, baseLabel);
		const scaleKey = scaleKeyOfSeries[index];
		const appearance = resolveSeriesAppearance({
			appearance: spec.chartAppearance ?? {},
			queryName: s.queryName,
			columnKey: resolveSeriesColumnKey(s, builderQueries),
			isStacked: stackedScaleKeys.has(scaleKey),
		});

		builder.addSeries({
			scaleKey,
			// A single visible point can't be drawn as a line — degrade to points
			// so the user still sees the datum (matches V1 behavior).
			drawStyle: hasSingleValidPoint ? DrawStyle.Points : DrawStyle.Line,
			label,
			colorMapping,
			spanGaps: resolveSeriesSpanGaps(appearance.spanGaps, minStep),
			lineStyle: resolveLineStyle(appearance.lineStyle),
			lineInterpolation: resolveLineInterpolation(appearance.lineInterpolation),
			showPoints: appearance.showPoints || hasSingleValidPoint,
			pointSize: DEFAULT_POINT_SIZE,
			fillMode: resolveAreaFillMode(appearance.fillMode),
			// Null and undefined both mean "kind default", which the chart layer resolves.
			fillOpacity: appearance.fillOpacity ?? undefined,
			isDarkMode,
			metric: s.labels,
			partialTimestamps: getPartialTimestamps(s.values),
		});
	});
}
