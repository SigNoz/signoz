import uPlot from 'uplot';

import {
	createDimElement,
	createOverlayElement,
	resolveOutlineColor,
	setRect,
} from './hoverOverlay';
import {
	HeatmapCellRange,
	HeatmapSelectionOverlay,
	HeatmapYAxis,
} from './types';

const SELECTION_BORDER_WIDTH = 2;

export function createSelectionOverlay(
	isDarkMode: boolean,
): HeatmapSelectionOverlay {
	const container = createOverlayElement();
	container.style.inset = '0';
	container.style.display = 'none';
	// A column at either end is only partly in view, as with the hover overlay.
	container.style.overflow = 'hidden';
	container.setAttribute('data-testid', 'heatmap-selection-overlay');

	const dims = Array.from({ length: 4 }, () => {
		const dim = createDimElement(isDarkMode);
		container.appendChild(dim);
		return dim;
	});

	const outline = createOverlayElement();
	outline.style.boxSizing = 'border-box';
	outline.style.border = `${SELECTION_BORDER_WIDTH}px solid ${resolveOutlineColor(
		isDarkMode,
	)}`;
	outline.setAttribute('data-testid', 'heatmap-selection-outline');
	container.appendChild(outline);

	return { container, outline, dims };
}

/** Outlines the range, snapped to cell edges, and dims the rest of the grid. */
export function showSelectionOverlay({
	overlay,
	u,
	yAxis,
	step,
	range,
}: {
	overlay: HeatmapSelectionOverlay;
	u: uPlot;
	yAxis: HeatmapYAxis;
	step: number;
	range: HeatmapCellRange;
}): void {
	const timestamps = u.data[0];
	const left = u.valToPos(timestamps[range.startColumn], 'x');
	const right = u.valToPos(timestamps[range.endColumn] + step, 'x');
	const top = u.valToPos(yAxis.edges[range.highRow + 1], 'y');
	const bottom = u.valToPos(yAxis.edges[range.lowRow], 'y');
	const width = u.over.clientWidth;
	const height = u.over.clientHeight;

	setRect(overlay.outline, left, top, right - left, bottom - top);

	const [dimAbove, dimBelow, dimLeft, dimRight] = overlay.dims;
	setRect(dimAbove, 0, 0, width, top);
	setRect(dimBelow, 0, bottom, width, height - bottom);
	setRect(dimLeft, 0, top, left, bottom - top);
	setRect(dimRight, right, top, width - right, bottom - top);

	overlay.container.style.display = 'block';
}
