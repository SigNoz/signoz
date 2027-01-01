import uPlot from 'uplot';

import { AXIS_SIDE } from '../constants';
import { isAxisDrawn, type LaidOutAxis } from '../utils/axis';

/**
 * Draws one line along the bottom of the plot that runs under every value axis, so
 * axes stacked beside the plot read as attached to it. uPlot draws only each axis's
 * own edge line, which leaves the outer ones floating. Styled like the x axis border.
 */
export function axisBaselineDrawHook(plot: uPlot): void {
	const axes: LaidOutAxis[] = plot.axes;
	const border = axes[0]?.border;
	if (!border?.stroke || border.show === false) {
		return;
	}

	const { pxRatio } = uPlot;
	let left = plot.bbox.left;
	let right = plot.bbox.left + plot.bbox.width;
	axes.forEach((axis) => {
		if (!isAxisDrawn(axis) || axis._pos === undefined) {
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
	// uPlot turns a configured colour into a function.
	ctx.strokeStyle =
		typeof border.stroke === 'function' ? border.stroke(plot, 0) : border.stroke;
	ctx.lineWidth = (border.width ?? 1) * pxRatio;
	ctx.beginPath();
	ctx.moveTo(Math.round(left), y);
	ctx.lineTo(Math.round(right), y);
	ctx.stroke();
	ctx.restore();
}
