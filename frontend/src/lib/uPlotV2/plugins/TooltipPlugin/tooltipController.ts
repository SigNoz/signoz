import { isEqual } from 'lodash-es';
import uPlot from 'uplot';

import {
	SeriesHit,
	TooltipControllerContext,
	TooltipControllerState,
	TooltipHitKind,
} from './types';
import {
	buildTransform,
	calculateTooltipOffset,
	isPlotInViewport,
} from './utils';

const WINDOW_OFFSET = 16;

/** Get the plot instance from the controller; returns null if never set or cleared. */
export function getPlot(controller: TooltipControllerState): uPlot | null {
	return controller.plot ?? null;
}

export function createInitialControllerState(): TooltipControllerState {
	return {
		plot: null,
		hoverActive: false,
		isAnySeriesActive: false,
		pinned: false,
		clickData: null,
		style: { transform: '', pointerEvents: 'none' },
		horizontalOffset: 0,
		verticalOffset: 0,
		seriesIndexes: [],
		focusedSeriesIndex: null,
		hit: null,
		clientX: 0,
		clientY: 0,
		syncedSeriesIndexes: null,
		cursorDrivenBySync: false,
		plotWithinViewport: false,
		windowWidth: window.innerWidth - WINDOW_OFFSET,
		windowHeight: window.innerHeight - WINDOW_OFFSET,
		pendingPinnedUpdate: false,
	};
}

/**
 * Keep track of the current window size and clear hover state
 * when the user resizes while hovering (to avoid an orphan tooltip).
 */
export function updateWindowSize(controller: TooltipControllerState): void {
	if (controller.hoverActive && !controller.pinned) {
		controller.hoverActive = false;
	}
	controller.windowWidth = window.innerWidth - WINDOW_OFFSET;
	controller.windowHeight = window.innerHeight - WINDOW_OFFSET;
}

/**
 * Mark whether the plot is currently inside the viewport.
 * This is used to decide if a synced tooltip should be shown at all.
 */
export function updatePlotVisibility(controller: TooltipControllerState): void {
	const plot = getPlot(controller);
	if (!plot) {
		controller.plotWithinViewport = false;
		return;
	}
	controller.plotWithinViewport = isPlotInViewport(
		plot.rect,
		controller.windowWidth,
		controller.windowHeight,
	);
}

/**
 * Helper to detect whether a scroll event actually happened inside
 * the plot container. Used so we only dismiss the tooltip when the
 * user scrolls the chart, not the whole page.
 */
export function isScrollEventInPlot(
	event: Event,
	controller: TooltipControllerState,
): boolean {
	const plot = getPlot(controller);
	return (
		event.target instanceof Node &&
		plot !== null &&
		event.target.contains(plot.root)
	);
}

export function shouldShowTooltipForSync(
	controller: TooltipControllerState,
	syncTooltipWithDashboard: boolean,
): boolean {
	return (
		controller.plotWithinViewport &&
		controller.isAnySeriesActive &&
		syncTooltipWithDashboard
	);
}

export function shouldShowTooltipForInteraction(
	controller: TooltipControllerState,
): boolean {
	return controller.hit != null;
}

/** The focused series as a hit; under sync, the cursor's index with no focus. */
export function resolveSeriesHit(
	controller: TooltipControllerState,
): SeriesHit | null {
	const {
		focusedSeriesIndex,
		seriesIndexes,
		cursorDrivenBySync,
		isAnySeriesActive,
	} = controller;
	if (focusedSeriesIndex == null && !(cursorDrivenBySync && isAnySeriesActive)) {
		return null;
	}
	return {
		kind: TooltipHitKind.Series,
		key: `series:${focusedSeriesIndex ?? ''}:${seriesIndexes.join(',')}`,
		data: { seriesIndex: focusedSeriesIndex, dataIndexes: seriesIndexes },
	};
}

/**
 * Re-resolves what the cursor is over; returns whether it changed. Frozen while
 * pinned, as the cursor is. A synced cursor never consults the chart's resolver,
 * so receivers only ever see series hits. A chart resolving nothing falls back to
 * the focused series, so lines drawn over a series chart leave its hover intact.
 */
export function refreshHit(ctx: TooltipControllerContext, u: uPlot): boolean {
	const { controller, resolveHit } = ctx;
	if (controller.pinned) {
		return false;
	}
	const hit =
		(resolveHit && !controller.cursorDrivenBySync ? resolveHit(u) : null) ??
		resolveSeriesHit(controller);
	const changed = hit?.key !== controller.hit?.key;
	controller.hit = hit;
	return changed;
}

export function updateHoverState(
	controller: TooltipControllerState,
	syncTooltipWithDashboard: boolean,
): void {
	// When pinned, keep hoverActive stable so the tooltip stays visible
	// until explicitly dismissed — the cursor lock fires asynchronously
	// and setSeries/setLegend can otherwise race and clear hoverActive.
	if (controller.pinned) {
		return;
	}
	// When the cursor is driven by dashboard‑level sync, we only show
	// the tooltip if the plot is in viewport and at least one series
	// is active. Otherwise we fall back to local interaction logic.
	controller.hoverActive = controller.cursorDrivenBySync
		? shouldShowTooltipForSync(controller, syncTooltipWithDashboard)
		: shouldShowTooltipForInteraction(controller);
}

export function createSetCursorHandler(
	ctx: TooltipControllerContext,
	syncTooltipWithDashboard: boolean,
): (u: uPlot) => void {
	return (u: uPlot): void => {
		const { controller } = ctx;
		controller.cursorDrivenBySync = u.cursor.event == null;

		// A chart's targets (lines) move with the cursor, not with series focus.
		if (refreshHit(ctx, u)) {
			updateHoverState(controller, syncTooltipWithDashboard);
			ctx.scheduleRender();
		}

		if (!controller.hoverActive) {
			return;
		}

		const { left = -10, top = -10 } = controller.hit?.anchor ?? u.cursor;
		if (left < 0 && top < 0) {
			return;
		}

		placeTooltip(ctx, u.rect.left + left, u.rect.top + top);
	};
}

/** Puts the tooltip beside `(clientX, clientY)`, flipped to stay in the viewport. */
export function placeTooltip(
	ctx: TooltipControllerContext,
	clientX: number,
	clientY: number,
): void {
	const { controller, layoutRef, containerRef } = ctx;
	const layout = layoutRef.current;
	if (!layout) {
		return;
	}
	controller.clientX = clientX;
	controller.clientY = clientY;

	const { width: layoutWidth, height: layoutHeight } = layout;
	const offsets = calculateTooltipOffset(
		clientX,
		clientY,
		layoutWidth,
		layoutHeight,
		controller.horizontalOffset,
		controller.verticalOffset,
		controller.windowWidth,
		controller.windowHeight,
	);

	controller.horizontalOffset = offsets.horizontalOffset;
	controller.verticalOffset = offsets.verticalOffset;

	const transform = buildTransform(
		clientX,
		clientY,
		controller.horizontalOffset,
		controller.verticalOffset,
	);

	// If the DOM node is mounted we move it directly to avoid
	// going through React; otherwise we cache the transform in
	// controller.style and ask the plugin to re‑render.
	if (containerRef.current) {
		containerRef.current.style.transform = transform;
	} else {
		controller.style = { ...controller.style, transform };
		ctx.scheduleRender();
	}
}

export function createSetLegendHandler(
	ctx: TooltipControllerContext,
	syncTooltipWithDashboard: boolean,
): (u: uPlot) => void {
	return (u: uPlot): void => {
		const { controller } = ctx;
		const plot = getPlot(controller);
		if (!plot?.cursor?.idxs) {
			return;
		}

		const newSeriesIndexes = [...plot.cursor.idxs];
		const isAnySeriesActive = newSeriesIndexes.some((v, i) => i > 0 && v != null);

		const previousCursorDrivenBySync = controller.cursorDrivenBySync;

		// Skip scheduling if legend data is unchanged
		const seriesIndexesChanged = !isEqual(
			controller.seriesIndexes,
			newSeriesIndexes,
		);

		controller.seriesIndexes = newSeriesIndexes;
		controller.isAnySeriesActive = isAnySeriesActive;
		controller.cursorDrivenBySync = u.cursor.event == null;
		const hitChanged = refreshHit(ctx, u);

		const previousHover = controller.hoverActive;
		updateHoverState(controller, syncTooltipWithDashboard);
		const hoverStateChanged = controller.hoverActive !== previousHover;

		const cursorDrivenBySyncChanged =
			controller.cursorDrivenBySync !== previousCursorDrivenBySync;

		// Only schedule when legend data, hover state, or sync‑driven state has changed
		if (
			seriesIndexesChanged ||
			hitChanged ||
			hoverStateChanged ||
			cursorDrivenBySyncChanged
		) {
			ctx.scheduleRender();
		}
	};
}

export function createSetSeriesHandler(
	ctx: TooltipControllerContext,
	syncTooltipWithDashboard: boolean,
): (u: uPlot, seriesIdx: number | null, opts: uPlot.Series) => void {
	return (u: uPlot, seriesIdx: number | null, opts: uPlot.Series): void => {
		const { controller } = ctx;
		if (!('focus' in opts)) {
			return;
		}

		// Remember which series is focused so we can drive hover
		// logic even when the tooltip is being synced externally.
		controller.focusedSeriesIndex = seriesIdx ?? null;
		controller.cursorDrivenBySync = u.cursor.event == null;
		refreshHit(ctx, u);
		updateHoverState(controller, syncTooltipWithDashboard);
		ctx.scheduleRender();
	};
}
