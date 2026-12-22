import uPlot, { type Axis } from 'uplot';

import { AXIS_SIDE } from '../constants';

/** uPlot keeps each laid-out axis's slot on the axis object, in CSS pixels. */
type LaidOutAxis = Axis & { _pos?: number; _size?: number; _show?: boolean };

/** The part of a uPlot instance the hook reads. */
export type BaselinePlot = {
	axes: LaidOutAxis[];
	bbox: uPlot.BBox;
	ctx: Pick<
		CanvasRenderingContext2D,
		| 'save'
		| 'restore'
		| 'beginPath'
		| 'moveTo'
		| 'lineTo'
		| 'stroke'
		| 'strokeStyle'
		| 'lineWidth'
	>;
};

/**
 * Draws one line along the bottom of the plot that runs under every value axis, so
 * axes stacked beside the plot read as attached to it. uPlot draws only each axis's
 * own edge line, which leaves the outer ones floating. Styled like the x axis border.
 */
export function axisBaselineDrawHook(plot: BaselinePlot): void {
	const { axes } = plot;
	const xAxis = axes[0];
	const border = xAxis?.border;
	if (!border || border.show === false || typeof border.stroke !== 'string') {
		return;
	}

	const { pxRatio } = uPlot;
	let left = plot.bbox.left;
	let right = plot.bbox.left + plot.bbox.width;
	axes.forEach((axis) => {
		if (!axis.show || axis._show === false || axis._pos === undefined) {
			return;
		}
		const size = axis._size ?? 0;
		if (axis.side === AXIS_SIDE.Left) {
			left = Math.min(left, axis._pos * pxRatio);
		} else if (axis.side === AXIS_SIDE.Right) {
			right = Math.max(right, (axis._pos + size) * pxRatio);
		}
	});

	const { ctx } = plot;
	const y = Math.round(plot.bbox.top + plot.bbox.height);
	ctx.save();
	ctx.strokeStyle = border.stroke;
	ctx.lineWidth = (border.width ?? 1) * pxRatio;
	ctx.beginPath();
	ctx.moveTo(Math.round(left), y);
	ctx.lineTo(Math.round(right), y);
	ctx.stroke();
	ctx.restore();
}
