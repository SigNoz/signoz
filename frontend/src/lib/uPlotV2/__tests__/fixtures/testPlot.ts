import uPlot from 'uplot';

import { createInteractionStore } from '../../interaction/store';
import type { CursorSnapshot, Hit, HitResolver } from '../../interaction/types';

/** A uPlot from the jest mock, carrying the fields a test reads. */
export function createTestPlot(fields: Partial<uPlot> = {}): uPlot {
	const plot = new uPlot(
		{ width: 100, height: 100, series: [] },
		[[]],
		document.createElement('div'),
	);
	return Object.assign(plot, fields);
}

export function rectAt(
	left: number,
	top: number,
	width = 100,
	height = 100,
): DOMRect {
	return {
		x: left,
		y: top,
		left,
		top,
		width,
		height,
		right: left + width,
		bottom: top + height,
		toJSON: (): Record<string, number> => ({ left, top, width, height }),
	};
}

const CURSOR: CursorSnapshot = {
	left: 0,
	top: 0,
	idx: null,
	idxs: [],
	viaSync: false,
};

/** What a chart's resolver finds under `cursor`, with nothing else going on. */
export const resolveHit = (
	resolver: HitResolver,
	plot: uPlot,
	cursor = CURSOR,
): Hit | null =>
	resolver.resolve(plot, cursor, createInteractionStore().getState());
