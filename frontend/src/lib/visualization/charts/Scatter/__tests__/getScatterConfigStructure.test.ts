import { ScatterAxisScale, type BuildScatterConfigArgs } from '../types';
import { getScatterConfigStructure } from '../utils';

const BASE: BuildScatterConfigArgs = {
	id: 'scatter',
	series: [
		{ label: 'cart', xs: [10, 20], ys: [100, 200] },
		{ label: 'checkout', xs: [30], ys: [300] },
	],
	isDarkMode: true,
	x: { unit: 'reqps', scale: ScatterAxisScale.Linear },
	y: { unit: 'ms', scale: ScatterAxisScale.Linear },
};

describe('getScatterConfigStructure', () => {
	it('is unchanged when only the point values move (a refresh)', () => {
		const refreshed: BuildScatterConfigArgs = {
			...BASE,
			series: [
				{ label: 'cart', xs: [11, 22, 33], ys: [101, 202, 303] },
				{ label: 'checkout', xs: [31], ys: [301] },
			],
		};

		expect(getScatterConfigStructure(refreshed)).toStrictEqual(
			getScatterConfigStructure(BASE),
		);
	});

	it('changes when a group appears or points gain a size channel', () => {
		const structure = getScatterConfigStructure(BASE);

		expect(
			getScatterConfigStructure({
				...BASE,
				series: [...BASE.series, { label: 'search', xs: [1], ys: [1] }],
			}),
		).not.toStrictEqual(structure);
		expect(
			getScatterConfigStructure({
				...BASE,
				series: BASE.series.map((entry) => ({
					...entry,
					sizes: entry.xs.map(() => 1),
				})),
			}),
		).not.toStrictEqual(structure);
	});

	it('changes when an auto axis switches transform with the data', () => {
		// Evenly spread across decades: linear. Skewed over three decades: log.
		const auto: BuildScatterConfigArgs = {
			...BASE,
			series: [
				{ label: 'cart', xs: [1, 2, 3, 4, 5], ys: [1, 250, 500, 750, 1000] },
			],
			y: { unit: 'ms', scale: ScatterAxisScale.Auto },
		};
		const spread: BuildScatterConfigArgs = {
			...auto,
			series: [
				{
					label: 'cart',
					xs: [1, 2, 3, 4, 5, 6, 7, 8, 9],
					ys: [1, 2, 3, 5, 8, 10, 20, 50, 1000],
				},
			],
		};

		expect(getScatterConfigStructure(spread)).not.toStrictEqual(
			getScatterConfigStructure(auto),
		);
	});
});
