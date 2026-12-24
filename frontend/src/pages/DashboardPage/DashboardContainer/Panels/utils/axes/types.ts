import type {
	DashboardtypesAxesDTO,
	DashboardtypesAxisChartAppearanceDTO,
	DashboardtypesAxisThresholdDTO,
	DashboardtypesPrecisionOptionDTO,
} from 'api/generated/services/sigNoz.schemas';
import type { PrecisionOption } from 'components/Graph/types';
import type { AxisProps } from 'lib/uPlotV2/config/types';
import type { Threshold } from 'lib/uPlotV2/hooks/types';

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
	side: AxisProps['side'];
	softMin?: number;
	softMax?: number;
	isLogScale: boolean;
	thresholds: Threshold[];
	hasSeries: boolean;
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

/** A spec threshold; one still being added in the editor may not name its axis yet. */
export type AxisThreshold = Omit<DashboardtypesAxisThresholdDTO, 'axisId'> &
	Partial<Pick<DashboardtypesAxisThresholdDTO, 'axisId'>>;

export interface ResolveAxesArgs {
	axes?: DashboardtypesAxesDTO;
	/** `formatting.unit`: the primary axis unit. */
	unit?: string;
	/** `formatting.decimalPrecision`: the primary axis's, inherited by a secondary axis with none of its own. */
	decimalPrecision?: DashboardtypesPrecisionOptionDTO;
	thresholds?: AxisThreshold[] | null;
	/** Scale keys the panel's series resolved to (`resolveSeriesScaleKey`); decides which axes are drawn. */
	usedScaleKeys: Set<string>;
}
