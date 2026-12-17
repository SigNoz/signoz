import cx from 'classnames';
import type uPlot from 'uplot';

import type { UPlotConfigBuilder } from '../../config/UPlotConfigBuilder';
import { DEFAULT_FOCUS_PROXIMITY_VALUE } from '../../constants';
import {
	groupLines,
	layoutBadgeRows,
	resolveLineHit,
	type LineGroup,
} from './geometry';
import type {
	OverlayLine,
	OverlayLineHitArea,
	OverlayLinesHit,
	OverlayLinesOptions,
	OverlayLinesPlugin,
} from './types';

import Styles from './OverlayLines.module.scss';

const DEFAULT_HIT_TOLERANCE_PX = 4;
const BADGE_GAP_PX = 2;
/** Before a badge has laid out (and in jsdom), in CSS px. */
const FALLBACK_BADGE_SIZE_PX = 16;
const DASH_PX = 3;
const DASH_GAP_PX = 3;
const DEFAULT_LINE_COLOR = 'var(--l2-foreground)';

interface DrawnGroup<T> {
	group: LineGroup<T>;
	element: HTMLDivElement;
	/** Top, then bottom. */
	badges: HTMLSpanElement[];
	/** Measured once: a badge's text never changes, so a redraw need not force layout. */
	size: { width: number; height: number } | null;
}

/** Dashes cycle through the member colours, one dash each. */
function dashPattern(colors: string[]): { image: string; period: number } {
	const unit = DASH_PX + DASH_GAP_PX;
	const stops = colors.map((color, index) => {
		const start = index * unit;
		return `${color} ${start}px ${start + DASH_PX}px, transparent ${start + DASH_PX}px ${start + unit}px`;
	});
	return {
		image: `linear-gradient(to bottom, ${stops.join(', ')})`,
		period: colors.length * unit,
	};
}

/** A cluster keeps every member colour as a ring segment; a stack blends them. */
function shapeFill(colors: string[], isCluster: boolean): string {
	if (colors.length === 1) {
		return colors[0];
	}
	if (!isCluster) {
		return `linear-gradient(45deg, ${colors.join(', ')})`;
	}
	const slice = 360 / colors.length;
	const stops = colors.map(
		(color, index) => `${color} ${index * slice}deg ${(index + 1) * slice}deg`,
	);
	return `conic-gradient(from -45deg, ${stops.join(', ')})`;
}

function createBadge<T>(
	position: string,
	text: string | undefined,
	group: LineGroup<T>,
): HTMLSpanElement {
	const badge = document.createElement('span');
	badge.className = cx(
		Styles.badge,
		text ? Styles.pill : Styles.diamond,
		position,
	);
	badge.dataset.testid = 'overlay-badge';
	if (text) {
		badge.textContent = text;
		return badge;
	}
	const shape = document.createElement('span');
	shape.className = Styles.shape;
	badge.appendChild(shape);
	if (group.lines.length > 1) {
		const count = document.createElement('span');
		count.className = Styles.count;
		count.textContent = String(group.lines.length);
		badge.appendChild(count);
	}
	return badge;
}

function createGroupElement<T>(
	group: LineGroup<T>,
	text: string | undefined,
): DrawnGroup<T> {
	const element = document.createElement('div');
	element.className = Styles.line;
	element.dataset.key = group.key;
	element.dataset.testid = 'overlay-line';
	if (group.lines.length > 1) {
		element.dataset.group = group.isCluster ? 'cluster' : 'stack';
	}

	const colors = group.lines.map((line) => line.color ?? DEFAULT_LINE_COLOR);
	element.style.setProperty('--line-color', colors[0]);
	element.style.setProperty('--shape-fill', shapeFill(colors, group.isCluster));
	if (colors.length > 1) {
		const dash = dashPattern(colors);
		element.style.setProperty('--dash-image', dash.image);
		element.style.setProperty('--dash-period', `${dash.period}px`);
	}

	const rule = document.createElement('span');
	rule.className = Styles.rule;
	element.appendChild(rule);

	const badges = [Styles.badgeTop, Styles.badgeBottom].map((position) => {
		const badge = createBadge(position, text, group);
		element.appendChild(badge);
		return badge;
	});

	return { group, element, badges, size: null };
}

/**
 * Vertical lines over the plot with a badge at each end, hover styling and a hit
 * resolver, as a DOM layer so the styling comes from the theme tokens. Lines at
 * one value draw as a stack; with `clusterPx`, lines close on screen as a cluster.
 */
export function createOverlayLines<K extends string, T>({
	kind,
	lines: initialLines,
	label,
	clusterPx,
	hitTolerancePx = DEFAULT_HIT_TOLERANCE_PX,
}: OverlayLinesOptions<K, T>): OverlayLinesPlugin<K, T> {
	let lines = initialLines;
	let plot: uPlot | null = null;
	let layer: HTMLDivElement | null = null;
	const drawn = new Map<string, DrawnGroup<T>>();
	let hitAreas: Array<OverlayLineHitArea & { group: LineGroup<T> }> = [];
	let hoveredKey: string | null = null;
	// One hit test per cursor position: uPlot asks the focus distance once per series,
	// and the tooltip asks again from several hooks.
	let lastHit: { left: number; top: number; index: number | null } | null = null;

	function clear(): void {
		drawn.forEach((entry) => entry.element.remove());
		drawn.clear();
		hitAreas = [];
	}

	function render(u: uPlot): void {
		if (!layer) {
			return;
		}
		const { min = -Infinity, max = Infinity } = u.scales.x;
		const positioned = lines
			.filter((line) => line.value >= min && line.value <= max)
			.sort((a, b) => a.value - b.value)
			.map((line) => ({ ...line, px: u.valToPos(line.value, 'x') }));
		const groups = groupLines(positioned, clusterPx);

		const keys = new Set(groups.map((group) => group.key));
		drawn.forEach((entry, key) => {
			if (!keys.has(key)) {
				entry.element.remove();
				drawn.delete(key);
			}
		});
		const entries = groups.map((group) => {
			let entry = drawn.get(group.key);
			if (!entry) {
				entry = createGroupElement(
					group,
					label?.(group.lines.map((line) => line.data)),
				);
				drawn.set(group.key, entry);
				layer?.appendChild(entry.element);
			}
			entry.group = group;
			return entry;
		});

		const sizes = entries.map((entry) => {
			if (!entry.size) {
				const rect = entry.badges[0].getBoundingClientRect();
				entry.size = {
					width: rect.width || FALLBACK_BADGE_SIZE_PX,
					height: rect.height || FALLBACK_BADGE_SIZE_PX,
				};
			}
			return entry.size;
		});
		const rows = layoutBadgeRows(
			entries.map(({ group }, index) => ({
				x: group.px - sizes[index].width / 2,
				width: sizes[index].width,
			})),
			BADGE_GAP_PX,
		);
		const plotHeight = u.over.clientHeight;

		lastHit = null;
		hitAreas = entries.map(({ group, element }, index) => {
			const x = group.px;
			const { width, height } = sizes[index];
			const offset = rows[index] * (height + BADGE_GAP_PX);
			element.style.left = `${x}px`;
			element.style.setProperty('--badge-offset', `${offset}px`);
			const left = x - width / 2;
			const right = x + width / 2;
			return {
				group,
				x,
				badges: [
					{ left, right, top: offset, bottom: offset + height },
					{
						left,
						right,
						top: plotHeight - offset - height,
						bottom: plotHeight - offset,
					},
				],
			};
		});
	}

	function resolveIndex(u: uPlot): number | null {
		const { left = -1, top = -1 } = u.cursor;
		if (left < 0 || top < 0) {
			return null;
		}
		if (lastHit?.left !== left || lastHit.top !== top) {
			lastHit = {
				left,
				top,
				index: resolveLineHit(hitAreas, left, top, hitTolerancePx),
			};
		}
		return lastHit.index;
	}

	function setHovered(u: uPlot, key: string | null): void {
		if (key === hoveredKey) {
			return;
		}
		hoveredKey = key;
		if (layer) {
			layer.dataset.hovered = String(key !== null);
		}
		drawn.forEach((entry, entryKey) => {
			entry.element.dataset.hovered = String(entryKey === key);
		});
		// The crosshair would cut through the badges.
		u.root
			.querySelectorAll<HTMLElement>('.u-cursor-x, .u-cursor-y')
			.forEach((cursorLine) => {
				cursorLine.style.visibility = key === null ? '' : 'hidden';
			});
	}

	return {
		hooks: {
			init: (u: uPlot): void => {
				plot = u;
				layer = document.createElement('div');
				layer.className = Styles.layer;
				layer.dataset.testid = 'overlay-lines';
				const veil = document.createElement('div');
				veil.className = Styles.veil;
				layer.appendChild(veil);
				u.over.appendChild(layer);
			},
			draw: render,
			setCursor: (u: uPlot): void => {
				const index = resolveIndex(u);
				setHovered(u, index === null ? null : hitAreas[index].group.key);
			},
			destroy: (): void => {
				clear();
				layer?.remove();
				layer = null;
				plot = null;
				hoveredKey = null;
			},
		},
		resolveHit: (u: uPlot): OverlayLinesHit<K, T> | null => {
			const index = resolveIndex(u);
			if (index === null) {
				return null;
			}
			const { group } = hitAreas[index];
			return {
				kind,
				key: `${kind}:${group.key}`,
				data: {
					members: group.lines.map((line) => line.data),
					isCluster: group.isCluster,
				},
			};
		},
		focusDistance: (
			u: uPlot,
			_seriesIdx: number,
			_dataIdx: number,
			valPos: number,
			curPos: number,
		): number =>
			resolveIndex(u) === null ? Math.abs(valPos - curPos) : Infinity,
		setLines: (next: OverlayLine<T>[]): void => {
			lines = next;
			// Same keys can carry new data, so nothing drawn is reused.
			clear();
			if (plot) {
				render(plot);
			}
		},
	};
}

export function applyOverlayLines<K extends string, T>(
	builder: UPlotConfigBuilder,
	plugin: OverlayLinesPlugin<K, T>,
): void {
	builder.addHook('init', plugin.hooks.init);
	builder.addHook('draw', plugin.hooks.draw);
	builder.addHook('setCursor', plugin.hooks.setCursor);
	builder.addHook('destroy', plugin.hooks.destroy);
	// Hovering a line should not also highlight the series behind it. The chart's own
	// proximity stays, including a disabled one.
	builder.setCursor({
		focus: {
			prox: builder.getCursorConfig().focus?.prox ?? DEFAULT_FOCUS_PROXIMITY_VALUE,
			dist: plugin.focusDistance,
		},
	});
}
