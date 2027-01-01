import { rangeUtil } from '@grafana/data';
import {
	type DashboardtypesAreaFillModeDTO,
	type DashboardtypesDistributionPercentilesDTO,
	type DashboardtypesDistributionStackModeDTO,
	type DashboardtypesDistributionYScaleDTO,
	DashboardtypesHeatmapYScaleDTO,
	DashboardtypesLegendPositionDTO,
	DashboardtypesPrecisionOptionDTO,
	Querybuildertypesv5BucketOptionsLinearDTOKind,
	type DashboardtypesHeatmapColorsDTO,
	type DashboardtypesLineInterpolationDTO,
	type DashboardtypesLineStyleDTO,
	type DashboardtypesSpanGapsDTO,
	type DashboardtypesStackModeDTO,
	type Querybuildertypesv5BucketOptionsDTO,
} from 'api/generated/services/sigNoz.schemas';
import { PrecisionOption, PrecisionOptionsEnum } from 'components/Graph/types';
import { LegendPosition } from 'lib/uPlotV2/components/types';
import {
	FillMode,
	LineInterpolation,
	LineStyle,
	StackMode,
} from 'lib/uPlotV2/config/types';
import { clampColorSteps } from 'lib/visualization/colorRamp/colorScale';
import { HeatmapAxisScale } from 'lib/uPlotV2/plugins/HeatmapPlugin/types';
import type { ColorRampOptions } from 'lib/visualization/colorRamp/types';
import { DistributionYScale } from 'lib/visualization/charts/Distribution/types';

import {
	AREA_FILL_MODE_MAP,
	DISTRIBUTION_Y_SCALE_MAP,
	HEATMAP_COLOR_MODE_MAP,
	HEATMAP_COLOR_SCALE_MAP,
	HEATMAP_PALETTE_MAP,
	HEATMAP_Y_SCALE_MAP,
	LEGEND_POSITION_MAP,
	LINE_INTERPOLATION_MAP,
	LINE_STYLE_MAP,
	STACK_MODE_MAP,
} from './enumMaps';

// Resolvers turning raw `spec` chart-appearance fields into runtime chart
// values, falling back to chart defaults for missing/unknown input.

/**
 * `spec.formatting.decimalPrecision` is a stringified-digit enum on the wire
 * (`'0'`–`'4'` plus the `'full'` sentinel). Maps to a numeric `PrecisionOption`
 * or the `'full'` sentinel; missing/unknown → `undefined` (chart default).
 */
export function resolveDecimalPrecision(
	precision: DashboardtypesPrecisionOptionDTO | undefined,
): PrecisionOption | undefined {
	if (!precision) {
		return undefined;
	}
	if (precision === DashboardtypesPrecisionOptionDTO.full) {
		return PrecisionOptionsEnum.FULL;
	}
	const parsed = Number(precision);
	if (
		parsed === 0 ||
		parsed === 1 ||
		parsed === 2 ||
		parsed === 3 ||
		parsed === 4
	) {
		return parsed;
	}
	return undefined;
}

/**
 * Resolves `spanGaps` to uPlot's value. `fillOnlyBelow: false` spans every gap regardless
 * of `fillLessThan`; a duration with no flag still thresholds (panels predating the flag).
 */
export function resolveSpanGaps(
	spanGaps: DashboardtypesSpanGapsDTO,
): boolean | number {
	const fillLessThan = spanGaps.fillLessThan;
	if (spanGaps.fillOnlyBelow === false || !fillLessThan) {
		return true;
	}
	const seconds = rangeUtil.isValidTimeSpan(fillLessThan)
		? rangeUtil.intervalToSeconds(fillLessThan)
		: Number(fillLessThan);
	return Number.isFinite(seconds) && seconds > 0 ? seconds : true;
}

/**
 * A series's `spanGaps` for the chart. A numeric one is a max gap in seconds, floored at the
 * step interval so a sub-step value doesn't break the line at every normal point.
 */
export function resolveSeriesSpanGaps(
	spanGaps: DashboardtypesSpanGapsDTO | undefined,
	minStep: number | undefined,
): boolean | number {
	const resolved = spanGaps ? resolveSpanGaps(spanGaps) : true;
	return typeof resolved === 'number' && minStep !== undefined
		? Math.max(minStep, resolved)
		: resolved;
}

/** Legend position; missing/unknown falls back to `BOTTOM` (chart default, V1 parity). */
export function resolveLegendPosition(
	position: DashboardtypesLegendPositionDTO | undefined,
): LegendPosition {
	if (position && position in LEGEND_POSITION_MAP) {
		return LEGEND_POSITION_MAP[position];
	}
	return LegendPosition.BOTTOM;
}

/** Missing/unknown falls back to `Solid`; an area panel is never a bare line. */
export function resolveAreaFillMode(
	fillMode: DashboardtypesAreaFillModeDTO | undefined,
): FillMode {
	if (fillMode && fillMode in AREA_FILL_MODE_MAP) {
		return AREA_FILL_MODE_MAP[fillMode];
	}
	return FillMode.Solid;
}

/** Missing/unknown falls back to `None` — series drawn independently. */
export function resolveStackMode(
	stack:
		| DashboardtypesStackModeDTO
		| DashboardtypesDistributionStackModeDTO
		| undefined,
): StackMode {
	if (stack && stack in STACK_MODE_MAP) {
		return STACK_MODE_MAP[stack];
	}
	return StackMode.None;
}

export function resolveDistributionPercentiles(
	percentiles: DashboardtypesDistributionPercentilesDTO | undefined,
): number[] {
	if (percentiles?.enabled === false) {
		return [];
	}
	return percentiles?.values ?? [];
}

export function resolveDistributionYScale(
	scale: DashboardtypesDistributionYScaleDTO | undefined,
): DistributionYScale {
	return scale && scale in DISTRIBUTION_Y_SCALE_MAP
		? DISTRIBUTION_Y_SCALE_MAP[scale]
		: DistributionYScale.Linear;
}

/**
 * Row-height distribution of a heatmap's bucket axis. Missing/unknown resolves to
 * `auto`, the one option that reads the bucket bounds rather than overriding them.
 * Under `auto`, linear bucketing gets a linear row layout: its bounds are evenly
 * spaced, and a log one would squeeze the axis into the bottom of the panel.
 */
export function resolveHeatmapAxisScale(
	scale: DashboardtypesHeatmapYScaleDTO | undefined,
	bucketKind?: Querybuildertypesv5BucketOptionsDTO['kind'],
): HeatmapAxisScale {
	const configured =
		scale && scale in HEATMAP_Y_SCALE_MAP
			? HEATMAP_Y_SCALE_MAP[scale]
			: HeatmapAxisScale.Auto;

	if (configured !== HeatmapAxisScale.Auto) {
		return configured;
	}
	return bucketKind === Querybuildertypesv5BucketOptionsLinearDTOKind.linear
		? HeatmapAxisScale.Linear
		: HeatmapAxisScale.Auto;
}

/**
 * `chartAppearance.colors` → the chart's colour options. Only fields the spec sets
 * are returned: the chart spreads this over its own defaults, so an explicit
 * `undefined` would erase one. `null` bounds pass through — that is the spec's own
 * way of asking for a derived one.
 */
export function resolveHeatmapColors(
	colors: DashboardtypesHeatmapColorsDTO | undefined,
): Partial<ColorRampOptions> {
	if (!colors) {
		return {};
	}
	return {
		...(colors.mode && { mode: HEATMAP_COLOR_MODE_MAP[colors.mode] }),
		...(colors.scale && { scale: HEATMAP_COLOR_SCALE_MAP[colors.scale] }),
		...(colors.palette && { palette: HEATMAP_PALETTE_MAP[colors.palette] }),
		...(colors.steps && { steps: clampColorSteps(colors.steps) }),
		...(colors.minCount !== undefined && { min: colors.minCount }),
		...(colors.maxCount !== undefined && { max: colors.maxCount }),
		...(colors.fill !== undefined && { fill: colors.fill }),
	};
}

export function resolveLineStyle(
	lineStyle: DashboardtypesLineStyleDTO | undefined,
): LineStyle {
	return lineStyle ? LINE_STYLE_MAP[lineStyle] : LineStyle.Solid;
}

export function resolveLineInterpolation(
	lineInterpolation: DashboardtypesLineInterpolationDTO | undefined,
): LineInterpolation {
	return lineInterpolation
		? LINE_INTERPOLATION_MAP[lineInterpolation]
		: LineInterpolation.Spline;
}
