import uPlot from 'uplot';

import { createFunnelBarsPathBuilder } from '../barsPathBuilder';
import { BAR_COLORS, HOVERED_BAR_COLORS } from '../constants';
import { HoveredBar } from '../types';

class FakePath {
	bars: number[] = [];

	rect(left: number): void {
		this.bars.push(left);
	}

	roundRect(left: number): void {
		this.bars.push(left);
	}
}

const plot = {
	data: [
		[0, 1],
		[90, 45],
		[10, 5],
	],
	valToPos: (value: number, scale: string): number =>
		scale === 'x' ? value * 100 : 200 - value,
} as unknown as uPlot;

function draw(
	type: HoveredBar['type'],
	hovered: HoveredBar | null,
): Record<string, number> {
	const build = createFunnelBarsPathBuilder({
		type,
		getHoveredBar: () => hovered,
	});
	const paths = build(plot, type === 'total' ? 1 : 2, 0, 1) as unknown as {
		fill: Map<string, FakePath>;
	};

	return Object.fromEntries(
		Array.from(paths.fill, ([color, path]) => [color, path.bars.length]),
	);
}

describe('createFunnelBarsPathBuilder', () => {
	const originalPath2D = global.Path2D;

	beforeAll(() => {
		global.Path2D = FakePath as unknown as typeof Path2D;
	});

	afterAll(() => {
		global.Path2D = originalPath2D;
	});

	it('draws every bar in the series colour when nothing is hovered', () => {
		expect(draw('total', null)).toStrictEqual({
			[BAR_COLORS.total]: 2,
			[HOVERED_BAR_COLORS.total]: 0,
		});
	});

	it('highlights only the hovered segment', () => {
		const hovered: HoveredBar = { index: 1, type: 'error' };

		expect(draw('error', hovered)).toStrictEqual({
			[BAR_COLORS.error]: 1,
			[HOVERED_BAR_COLORS.error]: 1,
		});
		expect(draw('total', hovered)[HOVERED_BAR_COLORS.total]).toBe(0);
	});
});
