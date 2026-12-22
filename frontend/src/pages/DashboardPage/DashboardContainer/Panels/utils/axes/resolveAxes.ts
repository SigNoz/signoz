import {
	type DashboardtypesAxesDTO,
	type DashboardtypesAxisChartAppearanceDTO,
	DashboardtypesAxisSideDTO,
	type DashboardtypesAxisThresholdDTO,
	type DashboardtypesPrecisionOptionDTO,
	DashboardtypesSecondaryAxisSideDTO,
} from 'api/generated/services/sigNoz.schemas';
import type { PrecisionOption } from 'components/Graph/types';
import type { Threshold } from 'lib/uPlotV2/hooks/types';
import type { BuilderQuery } from 'types/api/v5/queryRange';

import { getAggregationColumnKey } from '../../../queryV5/prepareScalarTables';
import type { PanelSeries } from '../../../queryV5/types';
import { resolveDecimalPrecision } from '../chartAppearance/resolvers';
import { PRIMARY_SCALE_KEY } from './constants';

/** Secondary axes derive their scale key from their id. */
export function secondaryScaleKey(id: string): string {
	return `y:${id}`;
}

/** uPlot axis sides: 1 is right, 3 is left. Keyed by the value both side enums share. */
const AXIS_SIDE: Record<`${DashboardtypesAxisSideDTO}`, 1 | 3> = {
	[DashboardtypesAxisSideDTO.left]: 3,
	[DashboardtypesAxisSideDTO.right]: 1,
};

/**
 * One Y axis in the shape the chart scaffolding consumes, whether it came from
 * the spec's primary fields (`formatting.unit`, `axes`, unassigned `thresholds`)
 * or from an `axes.secondary[]` entry.
 */
export interface ResolvedAxis {
	scaleKey: string;
	/** Title drawn beside the axis when set. */
	label?: string;
	unit?: string;
	side: 1 | 3;
	softMin?: number;
	softMax?: number;
	isLogScale: boolean;
	thresholds: Threshold[];
	/**
	 * Whether the axis is drawn. The scale always exists, so a threshold can still land
	 * on it; an axis with neither series nor thresholds has nothing to show.
	 */
	show: boolean;
	/** Secondary axes only: set fields override the panel's chart appearance. */
	appearance?: DashboardtypesAxisChartAppearanceDTO;
	/** Secondary axes only: decimals for this axis's ticks and tooltip rows. */
	decimalPrecision?: PrecisionOption;
}

export interface ResolveAxesArgs {
	axes?: DashboardtypesAxesDTO;
	/** `formatting.unit`: the primary axis unit. */
	unit?: string;
	/** `formatting.decimalPrecision`: inherited by a secondary axis with none of its own. */
	decimalPrecision?: DashboardtypesPrecisionOptionDTO;
	thresholds?: DashboardtypesAxisThresholdDTO[] | null;
	/**
	 * Scale keys the panel's series resolved to (`resolveSeriesScaleKey`). Decides which
	 * axes are drawn; left out, every axis with a series key or a threshold is.
	 */
	usedScaleKeys?: Set<string>;
}

type LabelThresholdFields = Pick<
	DashboardtypesAxisThresholdDTO,
	'value' | 'unit' | 'color' | 'label'
>;

/** Perses-shape thresholds → the draw-hook shape uPlotV2 consumes. */
export function mapThresholds(
	thresholds: LabelThresholdFields[] | null | undefined,
): Threshold[] {
	if (!thresholds || thresholds.length === 0) {
		return [];
	}
	return thresholds.map((t) => ({
		thresholdValue: t.value,
		thresholdColor: t.color,
		thresholdUnit: t.unit,
		thresholdLabel: t.label,
	}));
}

/** Thresholds by the axis id they name (`''` is the primary); one naming no axis is dropped. */
function groupThresholdsByAxis(
	thresholds: DashboardtypesAxisThresholdDTO[] | null | undefined,
	secondaryIds: Set<string>,
): Map<string, DashboardtypesAxisThresholdDTO[]> {
	const byAxis = new Map<string, DashboardtypesAxisThresholdDTO[]>();
	(thresholds ?? []).forEach((threshold) => {
		const axisId = threshold.axisId ?? '';
		if (axisId !== '' && !secondaryIds.has(axisId)) {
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
	const isUsed = (scaleKey: string, seriesKeys: number): boolean =>
		usedScaleKeys ? usedScaleKeys.has(scaleKey) : seriesKeys > 0;
	const primaryThresholds = mapThresholds(thresholdsByAxis.get(''));
	const primary: ResolvedAxis = {
		scaleKey: PRIMARY_SCALE_KEY,
		...(axes?.label && { label: axes.label }),
		unit,
		side: AXIS_SIDE[axes?.side ?? DashboardtypesAxisSideDTO.left],
		softMin: axes?.softMin ?? undefined,
		softMax: axes?.softMax ?? undefined,
		isLogScale: axes?.isLogScale ?? false,
		thresholds: primaryThresholds,
		// Without the resolved series the primary axis is assumed to carry some.
		show: usedScaleKeys
			? usedScaleKeys.has(PRIMARY_SCALE_KEY) || primaryThresholds.length > 0
			: true,
	};
	return [
		primary,
		...secondary.map((axis): ResolvedAxis => {
			const thresholds = mapThresholds(thresholdsByAxis.get(axis.id));
			const decimalPrecision = resolveDecimalPrecision(
				axis.decimalPrecision ?? panelDecimalPrecision,
			);
			return {
				scaleKey: secondaryScaleKey(axis.id),
				...(axis.label && { label: axis.label }),
				unit: axis.unit || undefined,
				side: AXIS_SIDE[axis.side ?? DashboardtypesSecondaryAxisSideDTO.right],
				softMin: axis.softMin ?? undefined,
				softMax: axis.softMax ?? undefined,
				isLogScale: axis.isLogScale ?? false,
				thresholds,
				show:
					isUsed(secondaryScaleKey(axis.id), axis.series?.length ?? 0) ||
					thresholds.length > 0,
				...(axis.chartAppearance && { appearance: axis.chartAppearance }),
				...(decimalPrecision !== undefined && { decimalPrecision }),
			};
		}),
	];
}

/** Column key → scale key for every series a secondary axis names. */
export function buildSeriesScaleKeys(
	axes: DashboardtypesAxesDTO | undefined,
): Map<string, string> {
	const scaleKeys = new Map<string, string>();
	(axes?.secondary ?? []).forEach((axis) => {
		(axis.series ?? []).forEach((key) => {
			scaleKeys.set(key, secondaryScaleKey(axis.id));
		});
	});
	return scaleKeys;
}

/**
 * The scale a flattened series is drawn on. Its column key is the one Table's
 * `columnUnits` uses (`A`, `A.p99(duration_nano)`, `F1`); a key no secondary
 * axis names, or that the queries no longer produce, lands on the primary axis.
 */
export function resolveSeriesScaleKey(
	series: PanelSeries,
	builderQueries: BuilderQuery[],
	seriesScaleKeys: Map<string, string>,
): string {
	if (seriesScaleKeys.size === 0) {
		return PRIMARY_SCALE_KEY;
	}
	const query = builderQueries.find((q) => q.name === series.queryName);
	const aggregations = query?.aggregations?.map((aggregation) => ({
		expression: 'expression' in aggregation ? (aggregation.expression ?? '') : '',
	}));
	const columnKey = getAggregationColumnKey(
		series.queryName,
		aggregations,
		series.aggregation.index,
	);
	return seriesScaleKeys.get(columnKey) ?? PRIMARY_SCALE_KEY;
}
