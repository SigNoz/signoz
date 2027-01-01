import uPlot from 'uplot';

import type { TitledAxis } from '../config/types';
import { AXIS_SIDE } from '../constants';
import { isAxisDrawn, type LaidOutAxis } from '../utils/axis';

/** The part of a uPlot instance the titles are drawn from. */
export type AxisTitlesPlot = {
	axes: (TitledAxis & LaidOutAxis)[];
	bbox: uPlot.BBox;
	ctx: Pick<
		CanvasRenderingContext2D,
		| 'save'
		| 'restore'
		| 'translate'
		| 'rotate'
		| 'fillText'
		| 'font'
		| 'fillStyle'
		| 'globalAlpha'
		| 'textAlign'
		| 'textBaseline'
	>;
};

/** Quieter than the tick labels, which carry the values. */
const TITLE_ALPHA = 0.6;

/**
 * Draws each titled axis's title: rotated beside a left or right axis, level under a
 * bottom one. uPlot's own label takes the tick labels' colour, so the title is drawn
 * here to be muted.
 */
export function drawAxisTitles(
	plot: AxisTitlesPlot,
	strokeOf: (axisIdx: number) => CanvasRenderingContext2D['fillStyle'],
): void {
	const { ctx, bbox } = plot;
	const { pxRatio } = uPlot;

	plot.axes.forEach((axis, index) => {
		const { title, side, labelFont, labelGap = 0, _lpos } = axis;
		if (!title || !isAxisDrawn(axis) || _lpos === undefined) {
			return;
		}
		const isHorizontal = side === AXIS_SIDE.Bottom;
		const outward = side === AXIS_SIDE.Left ? -1 : 1;
		const bandEdge = Math.round((_lpos + labelGap * outward) * pxRatio);

		ctx.save();
		// uPlot replaces the configured font with [font, size, …], scaled to the pixel ratio.
		ctx.font = labelFont?.[0] ?? ctx.font;
		ctx.fillStyle = strokeOf(index);
		ctx.globalAlpha = TITLE_ALPHA;
		ctx.textAlign = 'center';
		ctx.textBaseline = isHorizontal ? 'top' : 'bottom';
		if (isHorizontal) {
			ctx.translate(Math.round(bbox.left + bbox.width / 2), bandEdge);
		} else {
			ctx.translate(bandEdge, Math.round(bbox.top + bbox.height / 2));
			ctx.rotate((outward * Math.PI) / 2);
		}
		ctx.fillText(title, 0, 0);
		ctx.restore();
	});
}

export function axisTitlesDrawHook(plot: uPlot): void {
	drawAxisTitles(plot, (axisIdx) => {
		const { stroke } = plot.axes[axisIdx];
		return typeof stroke === 'function' ? stroke(plot, axisIdx) : (stroke ?? '');
	});
}
