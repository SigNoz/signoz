import {
	type DashboardtypesAxesDTO,
	DashboardtypesAxisSideDTO,
	type DashboardtypesAxisThresholdDTO,
} from 'api/generated/services/sigNoz.schemas';
import type { AxisProps } from 'lib/uPlotV2/config/types';
import { AXIS_SIDE, PRIMARY_SCALE_KEY } from 'lib/uPlotV2/constants';
import type { BuilderQuery } from 'types/api/v5/queryRange';

import { getAggregationColumnKey } from '../../../queryV5/prepareScalarTables';
import type { PanelSeries } from '../../../queryV5/types';
import { resolveDecimalPrecision } from '../chartAppearance/resolvers';
import { PRIMARY_AXIS_ID } from './constants';
import { mapThresholds } from './mapThresholds';
import type { ResolveAxesArgs, ResolvedAxis } from './types';

/** Secondary axes derive their scale key from their id. */
export function secondaryScaleKey(id: string): string {
	return `y:${id}`;
}

/** Keyed by the value both side enums share. */
const UPLOT_SIDE: Record<
	`${DashboardtypesAxisSideDTO}`,
	NonNullable<AxisProps['side']>
> = {
	[DashboardtypesAxisSideDTO.left]: AXIS_SIDE.Left,
	[DashboardtypesAxisSideDTO.right]: AXIS_SIDE.Right,
};

/** Thresholds by the axis id they name; one naming an unknown axis is dropped. */
function groupThresholdsByAxis(
	thresholds: DashboardtypesAxisThresholdDTO[] | null | undefined,
	secondaryIds: Set<string>,
): Map<string, DashboardtypesAxisThresholdDTO[]> {
	const byAxis = new Map<string, DashboardtypesAxisThresholdDTO[]>();
	(thresholds ?? []).forEach((threshold) => {
		const { axisId } = threshold;
		if (axisId !== PRIMARY_AXIS_ID && !secondaryIds.has(axisId)) {
			return;
		}
		byAxis.set(axisId, [...(byAxis.get(axisId) ?? []), threshold]);
	});
	return byAxis;
}

/** Primary axis first, then the secondary axes in spec order. */
export function resolveAxes({
	axes,
	unit,
	decimalPrecision: panelDecimalPrecision,
	thresholds,
	usedScaleKeys,
}: ResolveAxesArgs): ResolvedAxis[] {
	const secondary = axes?.secondary ?? [];
	const thresholdsByAxis = groupThresholdsByAxis(
		thresholds,
		new Set(secondary.map((axis) => axis.id)),
	);
	const hasPrimarySeries = usedScaleKeys.has(PRIMARY_SCALE_KEY);
	const primaryThresholds = mapThresholds(thresholdsByAxis.get(PRIMARY_AXIS_ID));
	const primaryDecimalPrecision = resolveDecimalPrecision(panelDecimalPrecision);
	const primary: ResolvedAxis = {
		scaleKey: PRIMARY_SCALE_KEY,
		...(axes?.label && { label: axes.label }),
		unit,
		side: UPLOT_SIDE[axes?.side ?? DashboardtypesAxisSideDTO.left],
		softMin: axes?.softMin ?? undefined,
		softMax: axes?.softMax ?? undefined,
		isLogScale: axes?.isLogScale ?? false,
		thresholds: primaryThresholds,
		hasSeries: hasPrimarySeries,
		show: hasPrimarySeries || primaryThresholds.length > 0,
		...(primaryDecimalPrecision !== undefined && {
			decimalPrecision: primaryDecimalPrecision,
		}),
	};
	return [
		primary,
		...secondary.map((axis): ResolvedAxis => {
			const scaleKey = secondaryScaleKey(axis.id);
			const hasSeries = usedScaleKeys.has(scaleKey);
			const thresholds = mapThresholds(thresholdsByAxis.get(axis.id));
			const decimalPrecision = resolveDecimalPrecision(
				axis.decimalPrecision ?? panelDecimalPrecision,
			);
			return {
				scaleKey,
				...(axis.label && { label: axis.label }),
				unit: axis.unit || undefined,
				side: UPLOT_SIDE[axis.side],
				softMin: axis.softMin ?? undefined,
				softMax: axis.softMax ?? undefined,
				isLogScale: axis.isLogScale ?? false,
				thresholds,
				hasSeries,
				show: hasSeries || thresholds.length > 0,
				...(decimalPrecision !== undefined && { decimalPrecision }),
			};
		}),
	];
}

/** Column key → scale key for every series a secondary axis names. */
export function buildScaleKeyByColumnKey(
	axes: DashboardtypesAxesDTO | undefined,
): Map<string, string> {
	const scaleKeyByColumnKey = new Map<string, string>();
	(axes?.secondary ?? []).forEach((axis) => {
		axis.series.forEach((key) => {
			scaleKeyByColumnKey.set(key, secondaryScaleKey(axis.id));
		});
	});
	return scaleKeyByColumnKey;
}

/**
 * The key axes and per-query overrides name a series by, the one Table's
 * `columnUnits` uses: `A`, `A.p99(duration_nano)`, `F1`.
 */
export function resolveSeriesColumnKey(
	series: PanelSeries,
	builderQueries: BuilderQuery[],
): string {
	const query = builderQueries.find((q) => q.name === series.queryName);
	const aggregations = query?.aggregations?.map((aggregation) => ({
		expression: 'expression' in aggregation ? (aggregation.expression ?? '') : '',
	}));
	return getAggregationColumnKey(
		series.queryName,
		aggregations,
		series.aggregation.index,
	);
}

/**
 * The scale a flattened series is drawn on. A column key no secondary axis names,
 * or that the queries no longer produce, lands on the primary axis.
 */
export function resolveSeriesScaleKey(
	series: PanelSeries,
	builderQueries: BuilderQuery[],
	scaleKeyByColumnKey: Map<string, string>,
): string {
	if (scaleKeyByColumnKey.size === 0) {
		return PRIMARY_SCALE_KEY;
	}
	const columnKey = resolveSeriesColumnKey(series, builderQueries);
	return scaleKeyByColumnKey.get(columnKey) ?? PRIMARY_SCALE_KEY;
}

/** Each series's scale key, aligned with `series`. */
export function resolveSeriesScaleKeys(
	series: PanelSeries[],
	builderQueries: BuilderQuery[],
	axes: DashboardtypesAxesDTO | undefined,
): string[] {
	const scaleKeyByColumnKey = buildScaleKeyByColumnKey(axes);
	return series.map((entry) =>
		resolveSeriesScaleKey(entry, builderQueries, scaleKeyByColumnKey),
	);
}
