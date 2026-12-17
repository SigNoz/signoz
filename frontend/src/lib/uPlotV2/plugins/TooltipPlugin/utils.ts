import type uPlot from 'uplot';

import type { CursorSnapshot, Hit } from '../../interaction/types';
import { TOOLTIP_OFFSET, type ChartClickData } from './types';

const WINDOW_OFFSET = 16;

export function isPlotInViewport(
	rect: uPlot.BBox,
	windowWidth: number,
	windowHeight: number,
): boolean {
	return (
		rect.top + rect.height <= windowHeight &&
		rect.top >= 0 &&
		rect.left >= 0 &&
		rect.left + rect.width <= windowWidth
	);
}

export function calculateVerticalOffset(
	currentOffset: number,
	clientY: number,
	tooltipHeight: number,
	windowHeight: number,
): number {
	const height = tooltipHeight + TOOLTIP_OFFSET;

	if (currentOffset !== 0) {
		if (clientY + height < windowHeight || clientY - height < 0) {
			return 0;
		}
		if (currentOffset !== -height) {
			return -height;
		}
		return currentOffset;
	}

	if (clientY + height > windowHeight && clientY - height >= 0) {
		return -height;
	}

	return 0;
}

export function calculateHorizontalOffset(
	currentOffset: number,
	clientX: number,
	tooltipWidth: number,
	windowWidth: number,
): number {
	const width = tooltipWidth + TOOLTIP_OFFSET;

	if (currentOffset !== 0) {
		if (clientX + width < windowWidth || clientX - width < 0) {
			return 0;
		}
		if (currentOffset !== -width) {
			return -width;
		}
		return currentOffset;
	}

	if (clientX + width > windowWidth && clientX - width >= 0) {
		return -width;
	}

	return 0;
}

export function calculateTooltipOffset(
	clientX: number,
	clientY: number,
	tooltipWidth: number,
	tooltipHeight: number,
	currentHorizontalOffset: number,
	currentVerticalOffset: number,
	windowWidth: number,
	windowHeight: number,
): { horizontalOffset: number; verticalOffset: number } {
	return {
		horizontalOffset: calculateHorizontalOffset(
			currentHorizontalOffset,
			clientX,
			tooltipWidth,
			windowWidth,
		),
		verticalOffset: calculateVerticalOffset(
			currentVerticalOffset,
			clientY,
			tooltipHeight,
			windowHeight,
		),
	};
}

export function buildTransform(
	clientX: number,
	clientY: number,
	hOffset: number,
	vOffset: number,
): string {
	const translateX =
		clientX + (hOffset === 0 ? TOOLTIP_OFFSET : -TOOLTIP_OFFSET);
	const translateY =
		clientY + (vOffset === 0 ? TOOLTIP_OFFSET : -TOOLTIP_OFFSET);
	const reflectX = hOffset === 0 ? '' : 'translateX(-100%)';
	const reflectY = vOffset === 0 ? '' : 'translateY(-100%)';

	return `translateX(${translateX}px) ${reflectX} translateY(${translateY}px) ${reflectY}`;
}

export interface TooltipLayout {
	width: number;
	height: number;
}

/** Which side of the anchor the tooltip sits on; remembered so it doesn't
 *  flip back and forth at the edge. */
export interface TooltipSide {
	horizontalOffset: number;
	verticalOffset: number;
}

/** Moves the tooltip next to a plot-relative anchor, flipping away from the
 *  viewport edges. Written to the DOM directly: it runs on every cursor move. */
export function placeTooltip(
	element: HTMLElement,
	plot: uPlot,
	anchor: { left: number; top: number },
	layout: TooltipLayout,
	side: TooltipSide,
): void {
	const rect = plot.rect ?? plot.over.getBoundingClientRect();
	const clientX = rect.left + anchor.left;
	const clientY = rect.top + anchor.top;
	const offsets = calculateTooltipOffset(
		clientX,
		clientY,
		layout.width,
		layout.height,
		side.horizontalOffset,
		side.verticalOffset,
		window.innerWidth - WINDOW_OFFSET,
		window.innerHeight - WINDOW_OFFSET,
	);
	side.horizontalOffset = offsets.horizontalOffset;
	side.verticalOffset = offsets.verticalOffset;
	element.style.transform = buildTransform(
		clientX,
		clientY,
		side.horizontalOffset,
		side.verticalOffset,
	);
}

export function isWindowShowingPlot(plot: uPlot): boolean {
	return isPlotInViewport(
		plot.rect ?? plot.over.getBoundingClientRect(),
		window.innerWidth - WINDOW_OFFSET,
		window.innerHeight - WINDOW_OFFSET,
	);
}

/** Typing in a field inside the tooltip must not trigger its shortcuts. */
export function isEditableTarget(target: EventTarget | null): boolean {
	return (
		target instanceof HTMLElement &&
		(target.isContentEditable ||
			target.closest('input, textarea, select, [contenteditable="true"]') != null)
	);
}

function resolveStroke(plot: uPlot, seriesIndex: number): string {
	const { stroke } = plot.series[seriesIndex];
	return String(
		typeof stroke === 'function' ? stroke(plot, seriesIndex) : stroke,
	);
}

/**
 * The click as the chart hosts have always received it, from the cursor
 * snapshot and the focused series at the time of the click.
 */
export function buildClickData(
	plot: uPlot,
	cursor: CursorSnapshot,
	seriesIndex: number | null,
	hit: Hit,
): ChartClickData {
	const xValue = plot.posToVal(cursor.left, 'x');
	const yValue = plot.posToVal(cursor.top, 'y');
	const rect = plot.rect ?? plot.over.getBoundingClientRect();
	const pointer = {
		mouseX: cursor.left,
		mouseY: cursor.top,
		absoluteMouseX: rect.left + cursor.left,
		absoluteMouseY: rect.top + cursor.top,
	};
	const xSeries = plot.data[0];

	// Faceted (scatter): no shared x, so there is no timestamp column to read.
	if (xSeries == null) {
		return {
			hit,
			xValue,
			yValue,
			focusedSeries: null,
			clickedDataTimestamp: xValue,
			...pointer,
		};
	}

	const dataIndex = cursor.idx ?? -1;
	const clickedDataTimestamp = xSeries[dataIndex] ?? xValue;
	const value = seriesIndex == null ? null : plot.data[seriesIndex]?.[dataIndex];
	const focusedSeries =
		seriesIndex != null && typeof value === 'number'
			? {
					seriesIndex,
					seriesName: plot.series[seriesIndex].label ?? `Series ${seriesIndex}`,
					value,
					color: resolveStroke(plot, seriesIndex),
				}
			: null;

	return {
		hit,
		xValue,
		yValue,
		focusedSeries,
		clickedDataTimestamp,
		...pointer,
	};
}
