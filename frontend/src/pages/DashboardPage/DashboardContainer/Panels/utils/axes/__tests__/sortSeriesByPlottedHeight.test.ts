import type { PanelSeries } from 'pages/DashboardPage/DashboardContainer/queryV5/types';

import { sortSeriesByPlottedHeight } from '../sortSeriesByPlottedHeight';
import { axesOf, secondaryAxisOf } from './fixtures';

const seriesOf = (queryName: string, values: number[]): PanelSeries => ({
	queryName,
	legend: queryName,
	labels: {},
	values: values.map((value, index) => ({ timestamp: index, value })),
	kind: 'series',
	aggregation: { index: 0, alias: '' },
});

describe('sortSeriesByPlottedHeight', () => {
	it('orders by each mean as a share of its own axis range, tallest first', () => {
		// Counts reach 5000 on the primary axis; p99 fills its own axis; B is a short bar.
		const series = [
			seriesOf('B', [900, 900]),
			seriesOf('A', [5000, 5000]),
			seriesOf('P', [4e9, 4e9]),
		];

		const sorted = sortSeriesByPlottedHeight(
			series,
			[],
			axesOf({
				secondary: [
					secondaryAxisOf({ id: 'lat', series: ['P'] }),
					secondaryAxisOf({ id: 'cnt', series: ['B'] }),
				],
			}),
		);

		// A and P each fill their axis (share 1); B shares an axis with nothing taller,
		// so it fills its own too. Ties fall back to the key, so the order is stable.
		expect(sorted.map((entry) => entry.queryName)).toStrictEqual(['A', 'B', 'P']);
	});

	it('interleaves axes by share of their own range, ties broken by key', () => {
		const series = [
			seriesOf('short', [1, 1]),
			seriesOf('tall', [80, 80]),
			seriesOf('other', [10, 10]),
			seriesOf('full', [100, 100]),
			seriesOf('cap', [20, 20]),
		];

		const sorted = sortSeriesByPlottedHeight(
			series,
			[],
			axesOf({
				secondary: [
					secondaryAxisOf({ id: 'x', series: ['cap', 'other', 'short'] }),
				],
			}),
		);

		// Primary range 100: full 1, tall 0.8. Secondary range 20: cap 1, other 0.5, short 0.05.
		expect(sorted.map((entry) => entry.queryName)).toStrictEqual([
			'cap',
			'full',
			'tall',
			'other',
			'short',
		]);
	});

	it('measures each axis to its soft max when that is above its data', () => {
		const series = [seriesOf('A', [100, 100]), seriesOf('B', [50, 50])];

		const sorted = sortSeriesByPlottedHeight(
			series,
			[],
			axesOf({
				softMin: 0,
				softMax: 10000,
				secondary: [
					secondaryAxisOf({ id: 'b', series: ['B'], softMin: 0, softMax: 100 }),
				],
			}),
		);

		// A fills 1% of the primary axis, B half of its own, so B paints first.
		expect(sorted.map((entry) => entry.queryName)).toStrictEqual(['B', 'A']);
	});

	it('is the plain mean sort without secondary axes', () => {
		const series = [seriesOf('low', [1]), seriesOf('high', [9])];

		expect(
			sortSeriesByPlottedHeight(series, [], undefined).map(
				(entry) => entry.queryName,
			),
		).toStrictEqual(['high', 'low']);
	});
});
