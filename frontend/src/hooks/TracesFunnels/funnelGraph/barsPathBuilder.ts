import uPlot from 'uplot';

import {
	BAR_COLORS,
	BAR_RADIUS_PX,
	BAR_WIDTH_RATIO,
	ERROR_INSET_PX,
	HOVERED_BAR_COLORS,
} from './constants';
import { HoveredBar } from './types';
import { getSegmentRect } from './utils';

/**
 * Draws one segment per step: success from zero, error on top of success.
 * `getHoveredBar` runs on every redraw.
 */
export function createFunnelBarsPathBuilder({
	type,
	getHoveredBar,
}: {
	type: HoveredBar['type'];
	getHoveredBar: () => HoveredBar | null;
}): uPlot.Series.PathBuilder {
	return (plot, seriesIdx): uPlot.Series.Paths => {
		const isError = type === 'error';
		const hovered = getHoveredBar();
		const path = new Path2D();
		const hoveredPath = new Path2D();
		const slot = plot.valToPos(1, 'x', true) - plot.valToPos(0, 'x', true);

		plot.data[0].forEach((x, index) => {
			const value = plot.data[seriesIdx][index] ?? 0;
			const baseValue = isError ? (plot.data[1][index] ?? 0) : 0;
			const rect = getSegmentRect({
				center: plot.valToPos(x, 'x', true),
				width: slot * BAR_WIDTH_RATIO,
				base: plot.valToPos(baseValue, 'y', true),
				top: plot.valToPos(baseValue + value, 'y', true),
				inset: isError ? ERROR_INSET_PX * uPlot.pxRatio : 0,
			});
			if (rect.height <= 0) {
				return;
			}
			const target =
				hovered?.type === type && hovered.index === index ? hoveredPath : path;
			if (isError) {
				target.rect(rect.left, rect.top, rect.width, rect.height);
			} else {
				target.roundRect(
					rect.left,
					rect.top,
					rect.width,
					rect.height,
					BAR_RADIUS_PX * uPlot.pxRatio,
				);
			}
		});

		return {
			stroke: null,
			fill: new Map([
				[BAR_COLORS[type], path],
				[HOVERED_BAR_COLORS[type], hoveredPath],
			]),
			clip: null,
			band: null,
			flags: 0,
		};
	};
}
