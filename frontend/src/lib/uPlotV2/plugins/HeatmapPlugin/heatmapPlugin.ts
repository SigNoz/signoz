import uPlot from 'uplot';

import {
	createColorRampResolver,
	ColorRampResolver,
	resolveColorDomain,
} from 'lib/visualization/colorRamp/colorScale';
import { resolveColumnIndex, resolveRowIndex } from './geometry';
import {
	createHoverOverlay,
	HeatmapHoverOverlay,
	showHoverOverlay,
} from './hoverOverlay';
import { createHatchPattern, drawCells, drawOverflowBoundary } from './paint';
import {
	HeatmapCell,
	type HeatmapCellHit,
	HeatmapHitKind,
	HeatmapYAxis,
} from './types';
import { type HitResolver, HitPriority } from '../../interaction/types';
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
}

/**
 * Registered through `UPlotConfigBuilder.addHook`, not as a `uPlot.Plugin`: uPlot
 * appends plugin hooks *after* the hook arrays, and `setCursor` must run before
 * the interaction plugin's so the cell is resolved when its resolver is asked.
 * As a plugin it trails a frame and the tooltip flashes at the origin.
 */
export interface HeatmapHooks {
	init: (u: uPlot) => void;
	draw: (u: uPlot) => void;
	setCursor: (u: uPlot) => void;
	destroy: (u: uPlot) => void;
	/** The cell `setCursor` found, for the interaction store. */
	hitResolver: HitResolver;
}

export function createHeatmapHooks({
	yAxis,
	step,
	colors,
	isDarkMode,
	seriesColor,
	dimOnHover = true,
	onHoverChange,
}: HeatmapRenderOptions): HeatmapHooks {
	let overlay: HeatmapHoverOverlay | null = null;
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

	function clearHover(): void {
		if (overlay) {
			overlay.container.style.display = 'none';
		}
		if (hovered === null) {
			return;
		}
		hovered = null;
		onHoverChange?.(null);
	}

	return {
		init: (u: uPlot): void => {
			overlay = createHoverOverlay(isDarkMode);
			u.over.appendChild(overlay.container);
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
			const { left = -10, top = -10 } = u.cursor;
			if (left < 0 || top < 0) {
				clearHover();
				return;
			}

			const column = resolveColumnIndex(
				u.data[0] as ArrayLike<number>,
				u.posToVal(left, 'x'),
				step,
			);
			const row = resolveRowIndex(yAxis.edges, u.posToVal(top, 'y'));
			if (column === null || row === null) {
				clearHover();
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

		hitResolver: {
			priority: HitPriority.Chart,
			// The count is part of the key: a refetch under a still cursor is a new cell.
			resolve: (): HeatmapCellHit | null =>
				hovered
					? {
							kind: HeatmapHitKind.Cell,
							key: `cell:${hovered.row}:${hovered.column}:${hovered.count ?? 'gap'}`,
							data: hovered,
						}
					: null,
		},

		destroy: (): void => {
			overlay?.container.remove();
			overlay = null;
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
