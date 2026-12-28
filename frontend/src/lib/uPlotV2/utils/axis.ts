import { Axis } from 'uplot';

import { X_SCALE_KEY } from '../constants';

/**
 * Calculate text width for longest value
 */
export function calculateTextWidth(
	self: uPlot,
	axis: Axis,
	values: string[] | undefined,
): number {
	if (!values || values.length === 0) {
		return 0;
	}

	// Find longest value
	const longestVal = values.reduce(
		(acc, val) => (val.length > acc.length ? val : acc),
		'',
	);

	if (longestVal === '' || !axis.font?.[0]) {
		return 0;
	}

	self.ctx.font = axis.font[0];
	return self.ctx.measureText(longestVal).width / devicePixelRatio;
}

export function getExistingAxisSize({
	uplotInstance,
	axis,
	values,
	axisIdx,
	cycleNum,
}: {
	uplotInstance: uPlot;
	axis: Axis;
	values?: string[];
	axisIdx: number;
	cycleNum: number;
}): number {
	const internalSize = (axis as { _size?: number })._size;
	if (internalSize !== undefined) {
		return internalSize;
	}

	const existingSize = axis.size;
	if (typeof existingSize === 'function') {
		return existingSize(uplotInstance, values ?? [], axisIdx, cycleNum);
	}

	return existingSize ?? 0;
}

/**
 * Sizes a value axis to its widest label. `outerMargin` is kept free beyond the labels,
 * which uPlot draws on the plot side of the slot, so an axis stacked outside this one
 * does not touch them.
 */
export function buildYAxisSizeCalculator(
	gap: number,
	outerMargin = 0,
): uPlot.Axis.Size {
	return (
		self: uPlot,
		values: string[] | undefined,
		axisIdx: number,
		cycleNum: number,
	): number => {
		const axis = self.axes[axisIdx];

		// Bail out, force convergence
		if (cycleNum > 1) {
			return getExistingAxisSize({
				uplotInstance: self,
				axis,
				values,
				axisIdx,
				cycleNum,
			});
		}

		let axisSize = (axis.ticks?.size ?? 0) + gap + outerMargin;
		axisSize += calculateTextWidth(self, axis, values);

		return Math.ceil(axisSize);
	};
}

/** An axis as uPlot keeps it once laid out, in CSS pixels. */
export type LaidOutAxis = Axis & {
	_pos?: number;
	_size?: number;
	/** The plot-side edge of the title band. */
	_lpos?: number;
	/** Cleared while every series of the axis is hidden. */
	_show?: boolean;
};

/** Whether the axis is on screen. */
export function isAxisDrawn({
	show,
	_show,
}: Pick<LaidOutAxis, 'show' | '_show'>): boolean {
	return !!show && _show !== false;
}

/** Whether the axis is the first value axis on screen. */
export function isFirstDrawnValueAxis(
	{ axes }: { axes: LaidOutAxis[] },
	axisIdx: number,
): boolean {
	return (
		axes.findIndex((axis) => axis.scale !== X_SCALE_KEY && isAxisDrawn(axis)) ===
		axisIdx
	);
}

/** Whether a series is focused and it is on another scale; uPlot lowers the alpha of the rest. */
export function isAxisUnfocused(
	{ series }: Pick<uPlot, 'series'>,
	scaleKey: string,
): boolean {
	const isDimmed = ({ alpha = 1 }: uPlot.Series): boolean => alpha < 1;
	const dataSeries = series.slice(1);
	return (
		dataSeries.some(isDimmed) &&
		!dataSeries.some((item) => item.scale === scaleKey && !isDimmed(item))
	);
}
