import { createTestPlot, rectAt } from '../../../__tests__/fixtures/testPlot';
import {
	type CursorSnapshot,
	type Hit,
	HitKind,
} from '../../../interaction/types';
import { buildClickData } from '../utils';

const cursor: CursorSnapshot = {
	left: 10,
	top: 20,
	idx: 1,
	idxs: [null, 1],
	viaSync: false,
};
const rect = rectAt(100, 200);
const hit: Hit = {
	kind: HitKind.Series,
	key: 'series:1',
	data: { seriesIndex: 1 },
};

describe('buildClickData', () => {
	it('skips the timestamp lookups on a faceted plot, which has no shared x series', () => {
		const plot = createTestPlot({
			rect,
			posToVal: (pos: number): number => pos * 2,
		});
		// A faceted plot has no shared x series, which AlignedData cannot express.
		Reflect.set(plot, 'data', [null]);

		expect(buildClickData(plot, cursor, 1, hit)).toStrictEqual({
			hit,
			xValue: 20,
			yValue: 40,
			focusedSeries: null,
			clickedDataTimestamp: 20,
			mouseX: 10,
			mouseY: 20,
			absoluteMouseX: 110,
			absoluteMouseY: 220,
		});
	});

	it('resolves the focused series and clicked timestamp on an aligned plot', () => {
		const plot = createTestPlot({
			data: [
				[100, 200, 300],
				[1, 2, 3],
			],
			rect,
			series: [{}, { label: 'cart', stroke: (): string => '#f00' }],
			posToVal: (pos: number): number => pos,
		});

		expect(buildClickData(plot, cursor, 1, hit)).toMatchObject({
			hit,
			focusedSeries: {
				seriesIndex: 1,
				seriesName: 'cart',
				value: 2,
				color: '#f00',
			},
			clickedDataTimestamp: 200,
		});
		expect(buildClickData(plot, cursor, null, hit).focusedSeries).toBeNull();
	});

	it("reads the focused series' own nearest point when the shared index is a gap", () => {
		const plot = createTestPlot({
			data: [
				[100, 200, 300],
				[1, null, 3],
			],
			rect,
			series: [{}, { label: 'cart', stroke: (): string => '#f00' }],
			posToVal: (pos: number): number => pos,
		});
		const onGap = { ...cursor, idx: 1, idxs: [null, 2] };

		expect(buildClickData(plot, onGap, 1, hit)).toMatchObject({
			focusedSeries: { seriesIndex: 1, value: 3 },
			clickedDataTimestamp: 300,
		});
	});
});
