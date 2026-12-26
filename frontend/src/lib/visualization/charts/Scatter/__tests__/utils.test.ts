import type { ScatterSeries } from '../types';
import { prepareScatterChartData } from '../utils';

jest.mock('lib/visualization/panels/utils/legendVisibilityUtils', () => ({
	getStoredSeriesVisibility: jest.fn(),
}));

const SERIES: ScatterSeries[] = [
	{ label: 'cart', xs: [10, 20], ys: [100, 200], sizes: [1, null] },
	{ label: 'checkout', xs: [30], ys: [0] },
];

describe('prepareScatterChartData', () => {
	it('lays series out as facets behind an empty x slot', () => {
		expect(prepareScatterChartData(SERIES)).toStrictEqual([
			null,
			[
				[10, 20],
				[100, 200],
				[1, null],
			],
			[[30], [0]],
		]);
	});
});
