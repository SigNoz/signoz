import {
	type DashboardtypesAxesDTO,
	DashboardtypesAxisSideDTO,
	DashboardtypesHeatmapYScaleDTO,
	DashboardtypesSecondaryAxisSideDTO,
} from 'api/generated/services/sigNoz.schemas';

import type { ConfigTileItem } from '../../controls/ConfigTiles/ConfigTiles';
import { TILE_DRAWINGS } from '../../controls/drawings/tileDrawings';
import type { AxisSideItem } from './AxisSideField';

/** Every axis scale a panel can offer; each section picks the ones its spec stores. */
export type AxisScale = 'auto' | 'linear' | 'log' | 'symlog';

const SCALE_TILES: Record<AxisScale, Omit<ConfigTileItem, 'value'>> = {
	auto: { label: 'Auto', drawing: TILE_DRAWINGS.scaleAuto },
	linear: { label: 'Linear', drawing: TILE_DRAWINGS.scaleLinear },
	log: { label: 'Logarithmic', drawing: TILE_DRAWINGS.scaleLog },
	symlog: { label: 'Symlog', drawing: TILE_DRAWINGS.scaleSymlog },
};

/** Tiles for `scales`, in the order given; `T` keeps the caller's own scale type. */
export function pickScaleOptions<T extends AxisScale>(
	scales: readonly T[],
): ConfigTileItem<T>[] {
	return scales.map((scale) => ({ ...SCALE_TILES[scale], value: scale }));
}

export const SCALE_HELP: Record<AxisScale, string> = {
	auto:
		'Logarithmic when all values are positive and span three or more orders of magnitude; otherwise linear.',
	linear: 'Evenly spaced values.',
	log: 'Spreads out values that span several orders of magnitude.',
	symlog: 'Logarithmic, but also handles zero and negative values.',
};

export const LOG_SCALE_OPTIONS = pickScaleOptions(['linear', 'log'] as const);

export const PRIMARY_SIDE_ITEMS: AxisSideItem<DashboardtypesAxisSideDTO>[] = [
	{ value: DashboardtypesAxisSideDTO.left, label: 'Left' },
	{ value: DashboardtypesAxisSideDTO.right, label: 'Right' },
];

export const SECONDARY_SIDE_ITEMS: AxisSideItem<DashboardtypesSecondaryAxisSideDTO>[] =
	[
		{ value: DashboardtypesSecondaryAxisSideDTO.left, label: 'Left' },
		{ value: DashboardtypesSecondaryAxisSideDTO.right, label: 'Right' },
	];

/** Heatmap bucket-axis scales; their values match `DashboardtypesHeatmapYScaleDTO`. */
export const BUCKET_SCALE_OPTIONS: ConfigTileItem<DashboardtypesHeatmapYScaleDTO>[] =
	[
		{
			value: DashboardtypesHeatmapYScaleDTO.auto,
			label: 'Auto',
			drawing: TILE_DRAWINGS.bucketsAuto,
		},
		{
			value: DashboardtypesHeatmapYScaleDTO.linear,
			label: 'Linear',
			drawing: TILE_DRAWINGS.bucketsLinear,
		},
		{
			value: DashboardtypesHeatmapYScaleDTO.log,
			label: 'Log',
			drawing: TILE_DRAWINGS.bucketsLog,
		},
		{
			value: DashboardtypesHeatmapYScaleDTO.symlog,
			label: 'Symlog',
			drawing: TILE_DRAWINGS.bucketsSymlog,
		},
	];

export const BUCKET_SCALE_HELP: Record<DashboardtypesHeatmapYScaleDTO, string> =
	{
		auto: 'Log for wide-ranging buckets like latency, otherwise linear.',
		linear: 'Rows evenly spaced by value.',
		log: 'More room for small values.',
		symlog: 'Log on both sides of zero, for buckets that cross it.',
	};

export const RANGE_HELP =
	'The axis always shows at least this range. Data outside it still stretches the axis.';

export const RANGE_INVERTED_ERROR = "Min can't be greater than Max.";

/** Past this many axes the plot has little room left. */
export const MAX_READABLE_AXES = 3;

export const TOO_MANY_AXES_HINT = `More than ${MAX_READABLE_AXES} axes squeeze the plot.`;

export const SAME_UNIT_LABEL_HINT =
	'Two axes share a unit; give each a label so the chart tells them apart.';

export const LAST_PRIMARY_SERIES_HINT =
	'The primary axis needs at least one series.';

export const ADD_AXIS_BLOCKED_HINT = `${LAST_PRIMARY_SERIES_HINT} Add and run another query, or free up a series, to add an axis.`;

export const NO_SERIES_HINT = 'Pick at least one series to save this axis.';

export const NO_SERIES_KEYS_HINT =
	'Series keys are known once the query runs; a ClickHouse SQL query cannot list them here.';

/** The `axes` keys that hold the primary axis. */
export const PRIMARY_FIELDS = [
	'softMin',
	'softMax',
	'isLogScale',
	'side',
	'label',
] as const satisfies readonly (keyof DashboardtypesAxesDTO)[];
