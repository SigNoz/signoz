import { Cursor, Options, PaddingSide } from 'uplot';

/** Every chart's horizontal scale. */
export const X_SCALE_KEY = 'x';

/** Every chart's main value scale; further Y axes derive theirs from an id. */
export const PRIMARY_SCALE_KEY = 'y';

/** `uPlot.Axis.Side`, an ambient const enum that isolated modules can't import. */
export const AXIS_SIDE = {
	Top: 0,
	Right: 1,
	Bottom: 2,
	Left: 3,
} as const;

const POINTS_FILL_COLOR = '#FFFFFF';

export const DEFAULT_HOVER_PROXIMITY_VALUE = 30; // only snap if within 30px horizontally
export const DEFAULT_FOCUS_PROXIMITY_VALUE = 1e6;
export const STEP_INTERVAL_MULTIPLIER = 3; // multiply the width computed by STEP_INTERVAL_MULTIPLIER to get the hover prox value

/** Opacity applied to the series that are NOT highlighted while a legend row is hovered. */
export const LEGEND_HIGHLIGHT_DIM_ALPHA = 0.16;
/** Stroke-width multiplier applied to the series highlighted from the legend. */
export const LEGEND_HIGHLIGHT_WIDTH_RATIO = 1.6;

/** The first x label is centred on the plot's left edge; without a left axis only padding holds its other half. */
const leftPadding: PaddingSide = (
	_u,
	_side,
	[, , hasBottomAxis, hasLeftAxis],
) => (hasBottomAxis && !hasLeftAxis ? 28 : 8);

export const DEFAULT_PLOT_CONFIG: Partial<Options> = {
	focus: {
		alpha: 0.3,
	},
	legend: {
		show: false,
	},
	padding: [16, 16, 8, leftPadding],
	series: [],
	hooks: {},
};

export const DEFAULT_CURSOR_CONFIG: Cursor = {
	drag: { setScale: true },
	points: {
		one: true,
		size: (u, seriesIdx) => (u.series[seriesIdx]?.points?.size ?? 0) * 3,
		width: (_u, _seriesIdx, size) => size / 4,
		stroke: (u, seriesIdx): string => {
			const points = u.series[seriesIdx]?.points;
			const strokeFn =
				typeof points?.stroke === 'function' ? points.stroke : undefined;
			const strokeValue =
				strokeFn !== undefined
					? strokeFn(u, seriesIdx)
					: typeof points?.stroke === 'string'
						? points.stroke
						: '';
			return `${strokeValue}90`;
		},
		fill: (): string => POINTS_FILL_COLOR,
	},
	focus: {
		prox: DEFAULT_FOCUS_PROXIMITY_VALUE,
	},
	hover: {
		prox: DEFAULT_HOVER_PROXIMITY_VALUE,
		bias: 0,
	},
};
