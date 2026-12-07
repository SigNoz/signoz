import {
	DashboardtypesLineInterpolationDTO,
	type DashboardtypesSecondaryAxisDTO,
	DashboardtypesStackModeDTO,
} from 'api/generated/services/sigNoz.schemas';
import { resolveDecimalPrecision } from 'pages/DashboardPage/DashboardContainer/Panels/utils/chartAppearance/resolvers';
import { formatPanelValue } from 'pages/DashboardPage/DashboardContainer/Panels/utils/formatPanelValue';

// Geometry of the axis sketch, in its own viewBox units.
export const PREVIEW = {
	width: 320,
	height: 110,
	plotTop: 10,
	plotBottom: 96,
	tickLength: 4,
	tickTextGap: 3,
	/** Room for the rotated axis label beyond the tick labels. */
	labelSpace: 14,
} as const;

export interface PreviewTick {
	y: number;
	text: string;
}

/** Advance of one character of the sketch's 9px monospace font. */
const CHAR_WIDTH = 5.6;
const MIN_GUTTER = 44;

export interface PreviewPlot {
	left: number;
	right: number;
}

/** The plot edges once each side leaves room for the widest tick label and the axis label. */
export function previewPlot(
	ticks: PreviewTick[],
	hasLabel: boolean,
): PreviewPlot {
	const widestTick = Math.max(...ticks.map((tick) => tick.text.length));
	const gutter = Math.max(
		MIN_GUTTER,
		Math.ceil(
			PREVIEW.tickLength +
				PREVIEW.tickTextGap +
				widestTick * CHAR_WIDTH +
				(hasLabel ? PREVIEW.labelSpace : 4),
		),
	);
	return { left: gutter, right: PREVIEW.width - gutter };
}

/** Two sample series as shares of the plot height, low enough to stack inside it. */
const SAMPLE_SERIES: [number[], number[]] = [
	[0.3, 0.5, 0.4, 0.6, 0.45],
	[0.15, 0.25, 0.2, 0.3, 0.25],
];

/** Three tick labels the axis would show, bottom to top, in its unit and decimals. */
export function previewTicks(
	axis: DashboardtypesSecondaryAxisDTO,
	isStackable: boolean,
): PreviewTick[] {
	const isPercent =
		isStackable && axis.stack === DashboardtypesStackModeDTO.percent;
	const min = axis.softMin ?? 0;
	const max = axis.softMax ?? min + 100;
	const values = isPercent
		? [0, 50, 100]
		: axis.isLogScale
			? [1, 10, 100]
			: [min, (min + max) / 2, max];
	const unit = isPercent ? 'percent' : axis.unit;
	const precision = resolveDecimalPrecision(axis.decimalPrecision ?? undefined);
	const ys = [
		PREVIEW.plotBottom,
		(PREVIEW.plotTop + PREVIEW.plotBottom) / 2,
		PREVIEW.plotTop,
	];
	return values.map((value, index) => ({
		y: ys[index],
		text: formatPanelValue(value, unit, precision),
	}));
}

/** The sample series as plot-height shares after the axis's stacking, bottom series first. */
export function previewSeries(
	stack: DashboardtypesStackModeDTO | undefined,
): number[][] {
	const [bottom, top] = SAMPLE_SERIES;
	if (stack === DashboardtypesStackModeDTO.normal) {
		return [bottom, bottom.map((value, index) => value + top[index])];
	}
	if (stack === DashboardtypesStackModeDTO.percent) {
		return [
			bottom.map((value, index) => value / (value + top[index])),
			bottom.map(() => 1),
		];
	}
	return [bottom, top];
}

interface Point {
	x: number;
	y: number;
}

function toPoints(shares: number[], plot: PreviewPlot): Point[] {
	const step = (plot.right - plot.left) / (shares.length - 1);
	const span = PREVIEW.plotBottom - PREVIEW.plotTop;
	return shares.map((share, index) => ({
		x: plot.left + index * step,
		y: PREVIEW.plotBottom - share * span,
	}));
}

/** Catmull-Rom through the points, as cubic Béziers. */
function splinePath(points: Point[]): string {
	return points
		.map((point, index) => {
			if (index === 0) {
				return `M${point.x} ${point.y}`;
			}
			const previous = points[index - 1];
			const before = points[index - 2] ?? previous;
			const after = points[index + 1] ?? point;
			const control1 = {
				x: previous.x + (point.x - before.x) / 6,
				y: previous.y + (point.y - before.y) / 6,
			};
			const control2 = {
				x: point.x - (after.x - previous.x) / 6,
				y: point.y - (after.y - previous.y) / 6,
			};
			return `C${control1.x} ${control1.y}, ${control2.x} ${control2.y}, ${point.x} ${point.y}`;
		})
		.join(' ');
}

/** SVG path of one series drawn with the given interpolation. */
export function previewPath(
	shares: number[],
	interpolation: DashboardtypesLineInterpolationDTO | undefined,
	plot: PreviewPlot,
): string {
	const points = toPoints(shares, plot);
	switch (interpolation) {
		case DashboardtypesLineInterpolationDTO.spline:
			return splinePath(points);
		case DashboardtypesLineInterpolationDTO.step_before:
			return points
				.map((point, index) =>
					index === 0 ? `M${point.x} ${point.y}` : `V${point.y} H${point.x}`,
				)
				.join(' ');
		case DashboardtypesLineInterpolationDTO.step_after:
			return points
				.map((point, index) =>
					index === 0 ? `M${point.x} ${point.y}` : `H${point.x} V${point.y}`,
				)
				.join(' ');
		default:
			return points
				.map((point, index) => `${index === 0 ? 'M' : 'L'}${point.x} ${point.y}`)
				.join(' ');
	}
}
