import uPlot from 'uplot';

import {
	createColorRampResolver,
	ColorRampResolver,
	resolveColorDomain,
} from 'lib/visualization/colorRamp/colorScale';
import {
	resolveCellRangeInBox,
	resolveColumnIndex,
	resolveRowIndex,
} from './geometry';
import {
	createHoverOverlay,
	HeatmapHoverOverlay,
	showHoverOverlay,
} from './hoverOverlay';
import { createHatchPattern, drawCells, drawOverflowBoundary } from './paint';
import {
	createSelectionOverlay,
	showSelectionOverlay,
} from './selectionOverlay';
import {
	HeatmapCell,
	HeatmapCellRange,
	HeatmapSelectionOverlay,
	HeatmapYAxis,
} from './types';
import { ColorRampOptions } from 'lib/visualization/colorRamp/types';

export interface HeatmapRenderOptions {
	yAxis: HeatmapYAxis;
	/** Column width in seconds. */
	step: number;
	colors: ColorRampOptions;
	isDarkMode: boolean;
	/** Opacity-mode fill when `colors.fill` is empty. */
	seriesColor: string;
	/** Default true. */
	dimOnHover?: boolean;
	/** `null` when the cursor leaves. */
	onHoverChange?: (cell: HeatmapCell | null) => void;
	/** When set, a drag selects a box of whole cells. */
	onBoxSelect?: (range: HeatmapCellRange) => void;
}

/**
 * Registered through `UPlotConfigBuilder.addHook`, not as a `uPlot.Plugin`: uPlot
 * appends plugin hooks *after* the hook arrays, and `setCursor` must run before
 * TooltipPlugin's so the focused row is resolved when the tooltip positions
 * itself. As a plugin it trails a frame and the tooltip flashes at the origin.
 */
export interface HeatmapHooks {
	init: (u: uPlot) => void;
	draw: (u: uPlot) => void;
	setCursor: (u: uPlot) => void;
	setSelect: (u: uPlot) => void;
	destroy: (u: uPlot) => void;
}

export function createHeatmapHooks({
	yAxis,
	step,
	colors,
	isDarkMode,
	seriesColor,
	dimOnHover = true,
	onHoverChange,
	onBoxSelect,
}: HeatmapRenderOptions): HeatmapHooks {
	let overlay: HeatmapHoverOverlay | null = null;
	let selectionOverlay: HeatmapSelectionOverlay | null = null;
	let hovered: HeatmapCell | null = null;
	let hatchPattern: CanvasPattern | null = null;

	// On auto, the domain comes from the data, but these hooks are captured once at
	// config-build time. Resolving lazily keeps a refetch on uPlot's `setData` path
	// rather than forcing a rebuild.
	let cachedData: uPlot.AlignedData | null = null;
	let cachedResolver: ColorRampResolver | null = null;

	function getResolver(u: uPlot): ColorRampResolver {
		if (cachedResolver && cachedData === u.data) {
			return cachedResolver;
		}
		cachedResolver = createColorRampResolver({
			options: colors,
			domain: resolveColorDomain(
				colors,
				u.data.slice(1) as Array<Array<number | null>>,
			),
			isDarkMode,
			seriesColor,
		});
		cachedData = u.data;
		return cachedResolver;
	}

	function isDragBoxOpen(u: uPlot): boolean {
		return u.select.width > 0 || u.select.height > 0;
	}

	/** Cells under uPlot's drag box; `null` when it is beside the grid. */
	function resolveDraggedRange(u: uPlot): HeatmapCellRange | null {
		const { left, top, width, height } = u.select;
		return resolveCellRangeInBox({
			timestamps: u.data[0],
			step,
			edges: yAxis.edges,
			top: yAxis.max,
			xStart: u.posToVal(left, 'x'),
			xEnd: u.posToVal(left + width, 'x'),
			yLow: u.posToVal(top + height, 'y'),
			yHigh: u.posToVal(top, 'y'),
		});
	}

	function hideSelection(): void {
		if (selectionOverlay) {
			selectionOverlay.container.style.display = 'none';
		}
	}

	function clearHover(u: uPlot): void {
		if (overlay) {
			overlay.container.style.display = 'none';
		}
		if (hovered === null) {
			return;
		}
		hovered = null;
		u.setSeries(null, { focus: true });
		onHoverChange?.(null);
	}

	return {
		init: (u: uPlot): void => {
			overlay = createHoverOverlay(isDarkMode);
			u.over.appendChild(overlay.container);
			if (onBoxSelect) {
				selectionOverlay = createSelectionOverlay(isDarkMode);
				u.over.appendChild(selectionOverlay.container);
				// The outline follows the drag cell by cell in place of uPlot's
				// free-form box.
				const nativeSelect = u.root.querySelector<HTMLElement>('.u-select');
				if (nativeSelect) {
					nativeSelect.style.visibility = 'hidden';
				}
			}
		},

		draw: (u: uPlot): void => {
			const timestamps = u.data[0] as ArrayLike<number> | undefined;
			if (!timestamps?.length || yAxis.rows.length === 0) {
				return;
			}
			const { ctx } = u;
			hatchPattern ??= createHatchPattern(ctx, isDarkMode);

			ctx.save();
			ctx.beginPath();
			ctx.rect(u.bbox.left, u.bbox.top, u.bbox.width, u.bbox.height);
			ctx.clip();
			drawCells({ u, yAxis, step, resolver: getResolver(u), hatchPattern });
			ctx.restore();

			drawOverflowBoundary({ u, yAxis, isDarkMode });
		},

		setCursor: (u: uPlot): void => {
			hideSelection();
			// uPlot updates its drag box before this hook. While it is open only the
			// snapped box shows: the hover cross and the tooltip would cover it.
			if (selectionOverlay && isDragBoxOpen(u)) {
				const range = resolveDraggedRange(u);
				if (range) {
					showSelectionOverlay({
						overlay: selectionOverlay,
						u,
						yAxis,
						step,
						range,
					});
				}
				clearHover(u);
				return;
			}

			const { left = -10, top = -10 } = u.cursor;
			if (left < 0 || top < 0) {
				clearHover(u);
				return;
			}

			const column = resolveColumnIndex(
				u.data[0] as ArrayLike<number>,
				u.posToVal(left, 'x'),
				step,
			);
			const row = resolveRowIndex(yAxis.edges, u.posToVal(top, 'y'));
			if (column === null || row === null) {
				clearHover(u);
				return;
			}
			const count =
				(u.data[row + 1] as Array<number | null> | undefined)?.[column] ?? null;
			// The count is part of the identity: a refetch swaps the data under a
			// stationary cursor, and the cell it points at then means something else.
			if (
				hovered?.row === row &&
				hovered?.column === column &&
				hovered?.count === count
			) {
				return;
			}

			hovered = { row, column, count };
			// Drives TooltipPlugin, which only shows a tooltip for a focused series.
			// uPlot's own focus is disabled here: it picks the series nearest in value
			// space, and a heatmap's value is a colour, not a y coordinate.
			u.setSeries(row + 1, { focus: true });
			if (overlay) {
				showHoverOverlay({
					overlay,
					u,
					yAxis,
					step,
					row,
					column,
					dim: dimOnHover,
				});
			}
			onHoverChange?.(hovered);
		},

		setSelect: (u: uPlot): void => {
			// uPlot leaves a drag's `mouseup` listener on the document when destroyed, so
			// a plot replaced mid-drag still gets here, with an outdated box.
			if (!selectionOverlay || !isDragBoxOpen(u)) {
				return;
			}
			const range = resolveDraggedRange(u);
			hideSelection();
			// `setScale: false` leaves the box open, and `setCursor` would keep
			// reading it.
			u.setSelect({ left: 0, top: 0, width: 0, height: 0 }, false);
			if (range) {
				onBoxSelect?.(range);
			}
		},

		destroy: (): void => {
			overlay?.container.remove();
			overlay = null;
			selectionOverlay?.container.remove();
			selectionOverlay = null;
			hatchPattern = null;
			cachedData = null;
			cachedResolver = null;
			// A rebuilt plot starts with no cursor, so a listener still holding this
			// cell would keep drawing a hover that no longer exists.
			if (hovered !== null) {
				hovered = null;
				onHoverChange?.(null);
			}
		},
	};
}
