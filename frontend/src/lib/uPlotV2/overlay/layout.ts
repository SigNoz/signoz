import type uPlot from 'uplot';

import { DASH_GAP_PX, DASH_PX } from './constants';
import { groupPoints } from './geometry';
import type {
	DrawnGroup,
	OverlayItem,
	OverlayRange,
	PositionedPoint,
} from './types';

function isOverlayRange<T>(item: OverlayItem<T>): item is OverlayRange<T> {
	return 'from' in item;
}

/** Dashes cycle through the member colours, one dash each. */
export function dashPattern(colors: string[]): {
	image: string;
	period: number;
} {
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

/** The even mix of the colours, in CSS since they may be theme tokens. */
export function blendColors(colors: string[]): string {
	return colors.reduce(
		(mix, color, index) =>
			`color-mix(in srgb, ${color} ${100 / (index + 1)}%, ${mix})`,
	);
}

/** A cluster keeps every member colour as a ring segment; a stack blends them. */
export function shapeFill(colors: string[], isCluster: boolean): string {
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

/** Items inside the x window, points stacked and clustered, in screen order. */
export function layoutGroups<T>(
	u: uPlot,
	items: OverlayItem<T>[],
	clusterPx: number | undefined,
): DrawnGroup<T>[] {
	const { min = -Infinity, max = Infinity } = u.scales.x;
	const toPx = (value: number): number => u.valToPos(value, 'x');
	const points: PositionedPoint<OverlayItem<T>>[] = [];
	const ranges: DrawnGroup<T>[] = [];
	items.forEach((item) => {
		if (isOverlayRange(item)) {
			if (item.to >= min && item.from <= max) {
				const span: [number, number] = [
					toPx(Math.max(item.from, min)),
					toPx(Math.min(item.to, max)),
				];
				ranges.push({
					key: item.key,
					px: (span[0] + span[1]) / 2,
					span,
					members: [item],
					isCluster: false,
				});
			}
		} else if (item.at >= min && item.at <= max) {
			points.push({
				key: item.key,
				value: item.at,
				px: toPx(item.at),
				data: item,
			});
		}
	});
	points.sort((a, b) => a.value - b.value);
	const groups = groupPoints(points, clusterPx).map((group): DrawnGroup<T> => ({
		key: group.key,
		px: group.px,
		members: group.members.map((point) => point.data),
		isCluster: group.isCluster,
	}));
	return [...groups, ...ranges];
}
