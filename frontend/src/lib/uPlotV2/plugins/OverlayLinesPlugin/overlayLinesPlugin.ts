import cx from 'classnames';
import type uPlot from 'uplot';

import type { UPlotConfigBuilder } from '../../config/UPlotConfigBuilder';
import type { TooltipHit } from '../TooltipPlugin/types';
import { layoutBadgeRows, resolveLineHit } from './geometry';
import type {
	OverlayLine,
	OverlayLineHitArea,
	OverlayLinesOptions,
	OverlayLinesPlugin,
} from './types';

import Styles from './OverlayLines.module.scss';

const DEFAULT_HIT_TOLERANCE_PX = 4;
const BADGE_GAP_PX = 2;
/** Before a badge has laid out (and in jsdom), in CSS px. */
const FALLBACK_BADGE_SIZE_PX = 16;

interface DrawnLine<T> {
	line: OverlayLine<T>;
	element: HTMLDivElement;
	/** Top, then bottom. */
	badges: HTMLSpanElement[];
}

function createLineElement<T>(line: OverlayLine<T>): DrawnLine<T> {
	const element = document.createElement('div');
	element.className = Styles.line;
	element.dataset.key = line.key;
	element.dataset.testid = 'overlay-line';
	if (line.color) {
		element.style.setProperty('--line-color', line.color);
	}

	const rule = document.createElement('span');
	rule.className = Styles.rule;
	element.appendChild(rule);

	const badges = [Styles.badgeTop, Styles.badgeBottom].map((position) => {
		const badge = document.createElement('span');
		badge.className = cx(
			Styles.badge,
			line.label ? Styles.pill : Styles.diamond,
			position,
		);
		badge.dataset.testid = 'overlay-badge';
		if (line.label) {
			badge.textContent = line.label;
		}
		element.appendChild(badge);
		return badge;
	});

	return { line, element, badges };
}

/**
 * Vertical lines over the plot with a badge at each end, hover styling and a hit
 * resolver, as a DOM layer so the styling comes from the theme tokens.
 */
export function createOverlayLines<K extends string, T>({
	kind,
	lines: initialLines,
	hitTolerancePx = DEFAULT_HIT_TOLERANCE_PX,
}: OverlayLinesOptions<K, T>): OverlayLinesPlugin<K, T> {
	let lines = initialLines;
	let plot: uPlot | null = null;
	let layer: HTMLDivElement | null = null;
	const drawn = new Map<string, DrawnLine<T>>();
	let hitAreas: Array<OverlayLineHitArea & { line: OverlayLine<T> }> = [];
	let hoveredKey: string | null = null;

	function render(u: uPlot): void {
		if (!layer) {
			return;
		}
		const { min = -Infinity, max = Infinity } = u.scales.x;
		const keys = new Set(lines.map((line) => line.key));
		drawn.forEach((entry, key) => {
			if (!keys.has(key)) {
				entry.element.remove();
				drawn.delete(key);
			}
		});

		const visible = lines.filter((line) => {
			let entry = drawn.get(line.key);
			if (!entry) {
				entry = createLineElement(line);
				drawn.set(line.key, entry);
				layer?.appendChild(entry.element);
			}
			const isVisible = line.value >= min && line.value <= max;
			entry.element.style.display = isVisible ? '' : 'none';
			return isVisible;
		});

		const positions = visible.map((line) => u.valToPos(line.value, 'x'));
		const sizes = visible.map((line) => {
			const rect = (
				drawn.get(line.key) as DrawnLine<T>
			).badges[0].getBoundingClientRect();
			return {
				width: rect.width || FALLBACK_BADGE_SIZE_PX,
				height: rect.height || FALLBACK_BADGE_SIZE_PX,
			};
		});
		const rows = layoutBadgeRows(
			visible.map((_, index) => ({
				x: positions[index] - sizes[index].width / 2,
				width: sizes[index].width,
			})),
			BADGE_GAP_PX,
		);
		const plotHeight = u.over.clientHeight;

		hitAreas = visible.map((line, index) => {
			const entry = drawn.get(line.key) as DrawnLine<T>;
			const x = positions[index];
			const { width, height } = sizes[index];
			const offset = rows[index] * (height + BADGE_GAP_PX);
			entry.element.style.left = `${x}px`;
			entry.element.style.setProperty('--badge-offset', `${offset}px`);
			const left = x - width / 2;
			const right = x + width / 2;
			return {
				line,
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
		return resolveLineHit(hitAreas, left, top, hitTolerancePx);
	}

	function setHovered(u: uPlot, key: string | null): void {
		if (key === hoveredKey) {
			return;
		}
		hoveredKey = key;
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
				u.over.appendChild(layer);
			},
			draw: render,
			setCursor: (u: uPlot): void => {
				const index = resolveIndex(u);
				setHovered(u, index === null ? null : hitAreas[index].line.key);
			},
			destroy: (): void => {
				layer?.remove();
				layer = null;
				plot = null;
				drawn.clear();
				hitAreas = [];
				hoveredKey = null;
			},
		},
		resolveHit: (u: uPlot): TooltipHit<K, T> | null => {
			const index = resolveIndex(u);
			if (index === null) {
				return null;
			}
			const { line } = hitAreas[index];
			return { kind, key: `${kind}:${line.key}`, data: line.data };
		},
		setLines: (next: OverlayLine<T>[]): void => {
			lines = next;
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
}
