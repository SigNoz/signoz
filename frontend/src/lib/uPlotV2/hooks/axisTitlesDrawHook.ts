import uPlot from 'uplot';

import type { TitledAxis } from '../config/types';
import { AXIS_SIDE } from '../constants';

/** uPlot keeps the plot-side edge of an axis's title band on the axis, in CSS pixels. */
type LaidOutAxis = TitledAxis & { _lpos?: number; _show?: boolean };

/** Quieter than the tick labels, which carry the values. */
const TITLE_ALPHA = 0.6;

/**
 * Draws each titled value axis's title rotated beside it. uPlot's own label takes the
 * tick labels' colour, so the title is drawn here to be muted.
 */
export function axisTitlesDrawHook(u: uPlot): void {
	const { ctx, bbox } = u;
	const { pxRatio } = uPlot;

	u.axes.forEach((axis: LaidOutAxis, index) => {
		const { title, side, stroke, labelFont, labelGap = 0, _lpos, _show } = axis;
		if (!title || !axis.show || _show === false || _lpos === undefined) {
			return;
		}
		const outward = side === AXIS_SIDE.Left ? -1 : 1;

		ctx.save();
		// uPlot replaces the configured font with [font, size, …], scaled to the pixel ratio.
		ctx.font = labelFont?.[0] ?? ctx.font;
		ctx.fillStyle =
			typeof stroke === 'function' ? stroke(u, index) : (stroke ?? '');
		ctx.globalAlpha = TITLE_ALPHA;
		ctx.textAlign = 'center';
		ctx.textBaseline = 'bottom';
		ctx.translate(
			Math.round((_lpos + labelGap * outward) * pxRatio),
			Math.round(bbox.top + bbox.height / 2),
		);
		ctx.rotate((outward * Math.PI) / 2);
		ctx.fillText(title, 0, 0);
		ctx.restore();
	});
}
