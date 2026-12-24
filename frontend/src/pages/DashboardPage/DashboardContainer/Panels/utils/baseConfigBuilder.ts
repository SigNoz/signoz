import { Timezone } from 'components/CustomTimePicker/timezoneUtils';
import { PanelMode } from 'lib/visualization/panels/types';
import onClickPlugin, {
	OnClickPluginOpts,
} from 'lib/uPlotLib/plugins/onClickPlugin';
import { DistributionType } from 'lib/uPlotV2/config/types';
import { UPlotConfigBuilder } from 'lib/uPlotV2/config/UPlotConfigBuilder';
import { axisBaselineDrawHook } from 'lib/uPlotV2/hooks/axisBaselineDrawHook';
import { axisTitlesDrawHook } from 'lib/uPlotV2/hooks/axisTitlesDrawHook';
import { ThresholdsDrawHookOptions } from 'lib/uPlotV2/hooks/types';
import { MetricRangePayloadProps } from 'types/api/metrics/getQueryRange';
import uPlot from 'uplot';

import type { ResolvedAxis } from './axes/types';
import {
	resolveSelectionPreferencesSource,
	shouldSaveSelectionPreference,
} from './selectionPreferences';

/**
 * Inputs for the shared V2 chart pipeline. Accepts perses-shaped inputs directly
 * so callers don't translate per panel. Wires only the scaffolding (scales,
 * thresholds, axes, drag-to-zoom, click plugin); series rendering is per-panel.
 */
export interface BuildBaseConfigArgs {
	panelId: string;
	/**
	 * X axis plots timestamps, so its ticks format as dates/times. Each kind states this
	 * for itself — a bucketed x axis (histogram) passes false.
	 */
	isTimeAxis: boolean;
	isDarkMode: boolean;
	timezone: Timezone;
	panelMode: PanelMode;

	/**
	 * Y axes, primary first (`resolveAxes`). Each gets a scale, an axis and its own
	 * threshold hook; only the primary draws gridlines.
	 */
	axes: ResolvedAxis[];

	/** Per-query step intervals from the response exec stats. */
	stepIntervals?: Record<string, number>;
	/** Payload for the shared click plugin; omitted by panels without click interactions. */
	clickPayload?: MetricRangePayloadProps;

	/** Time-range clamps for the X scale (typically from `getTimeRange(apiResponse)`). */
	minTimeScale?: number;
	maxTimeScale?: number;

	/** Optional — histogram and other non-time panels omit drag-to-zoom. */
	onDragSelect?: (start: number, end: number) => void;
	onClick?: OnClickPluginOpts['onClick'];
}

/** What a kind's build args pass straight through; the rest is derived from its spec. */
export type PanelChromeArgs = Pick<
	BuildBaseConfigArgs,
	'panelId' | 'isDarkMode' | 'timezone' | 'panelMode'
>;

export type TimeAxisChromeArgs = PanelChromeArgs &
	Pick<
		BuildBaseConfigArgs,
		'stepIntervals' | 'minTimeScale' | 'maxTimeScale' | 'onDragSelect' | 'onClick'
	>;

/** Breathing room between two value axes drawn on the same side. */
const STACKED_AXIS_MARGIN_PX = 8;

/** With this many value axes, hovering a series fades the axes it isn't on. */
const MIN_AXES_TO_DIM = 2;

/**
 * Builds the panel-agnostic scaffolding of a uPlot chart (scales, thresholds,
 * axes, drag-to-zoom, click plugin). Callers then `addSeries`/`addPlugin` on the
 * returned builder for their own rendering.
 */
export function buildBaseConfig({
	panelId,
	isTimeAxis,
	isDarkMode,
	timezone,
	panelMode,
	axes,
	stepIntervals,
	clickPayload,
	minTimeScale,
	maxTimeScale,
	onDragSelect,
	onClick,
}: BuildBaseConfigArgs): UPlotConfigBuilder {
	const isLogScale = axes[0]?.isLogScale ?? false;

	const builder = new UPlotConfigBuilder({
		id: panelId,
		onDragSelect,
		tzDate: makeTzDate(timezone),
		shouldSaveSelectionPreference: shouldSaveSelectionPreference(panelMode),
		selectionPreferencesSource: resolveSelectionPreferencesSource(panelMode),
		stepInterval: stepIntervals ? minStepInterval(stepIntervals) : undefined,
	});

	builder.addScale({
		scaleKey: 'x',
		time: true,
		min: minTimeScale,
		max: maxTimeScale,
		logBase: isLogScale ? 10 : undefined,
		distribution: isLogScale
			? DistributionType.Logarithmic
			: DistributionType.Linear,
	});

	axes.forEach((axis) => {
		const thresholdOptions: ThresholdsDrawHookOptions = {
			scaleKey: axis.scaleKey,
			thresholds: axis.thresholds,
			yAxisUnit: axis.unit,
		};
		builder.addThresholds(thresholdOptions);
		builder.addScale({
			scaleKey: axis.scaleKey,
			time: false,
			min: undefined,
			max: undefined,
			softMin: axis.softMin,
			softMax: axis.softMax,
			thresholds: thresholdOptions,
			hasNoSeries: !axis.hasSeries,
			logBase: axis.isLogScale ? 10 : undefined,
			distribution: axis.isLogScale
				? DistributionType.Logarithmic
				: DistributionType.Linear,
		});
	});

	if (typeof onClick === 'function') {
		builder.addPlugin(onClickPlugin({ onClick, apiResponse: clickPayload }));
	}

	builder.addAxis({
		scaleKey: 'x',
		show: true,
		side: 2,
		isDarkMode,
		isLogScale,
		isTimeAxis,
	});

	// Only one value axis draws gridlines: the primary, or the first drawn one once the
	// primary carries nothing.
	const drawnAxes = axes.filter((axis) => axis.show);
	const gridScaleKey = drawnAxes[0]?.scaleKey;
	// uPlot stacks same-side axes outward in order, so every drawn axis but the last on
	// its side has another one outside it.
	const outermostBySide = new Map(
		drawnAxes.map((axis) => [axis.side, axis.scaleKey]),
	);
	if (drawnAxes.some((axis) => axis.label)) {
		builder.addHook('draw', axisTitlesDrawHook);
	}
	if (drawnAxes.length > 1) {
		builder.addHook('draw', axisBaselineDrawHook);
	}
	axes.forEach((axis) => {
		builder.addAxis({
			scaleKey: axis.scaleKey,
			show: axis.show,
			side: axis.side,
			isDarkMode,
			isLogScale: axis.isLogScale,
			yAxisUnit: axis.unit,
			decimalPrecision: axis.decimalPrecision,
			shouldDimOnFocus: drawnAxes.length >= MIN_AXES_TO_DIM,
			...(axis.label && { title: axis.label }),
			...(axis.show &&
				outermostBySide.get(axis.side) !== axis.scaleKey && {
					outerMargin: STACKED_AXIS_MARGIN_PX,
				}),
			...(axis.scaleKey !== gridScaleKey && {
				grid: { show: false },
				showBorder: true,
			}),
		});
	});

	return builder;
}

function makeTzDate(
	timezone: Timezone,
): ((timestamp: number) => Date) | undefined {
	if (!timezone) {
		return undefined;
	}
	return (timestamp: number): Date =>
		uPlot.tzDate(new Date(timestamp * 1e3), timezone.value);
}

/**
 * Smallest per-query step interval (seconds), fed to uPlot so tick density matches the
 * densest query. Falls back to `undefined` (uPlot "auto") on an empty map, since
 * `Math.min` returns `Infinity` there and would corrupt scale math.
 */
export function minStepInterval(
	stepIntervals: Record<string, number>,
): number | undefined {
	const values = Object.values(stepIntervals);
	if (values.length === 0) {
		return undefined;
	}
	const min = Math.min(...values);
	return Number.isFinite(min) ? min : undefined;
}
