import { buildFunnelGraphConfig } from '../config';

const config = buildFunnelGraphConfig({
	successSteps: [23280, 100],
	errorSteps: [720, 0],
	totalSteps: 2,
	isDarkMode: true,
	getHoveredBar: () => null,
}).getConfig();

function range(scale: 'x' | 'y'): unknown {
	const range = config.scales?.[scale]?.range as (() => unknown) | undefined;
	return range?.();
}

describe('buildFunnelGraphConfig', () => {
	it('gives each step a slot on x and fits the tallest stack on y', () => {
		expect(range('x')).toStrictEqual([-0.5, 1.5]);
		expect(range('y')).toStrictEqual([0, 25000]);
	});

	it('draws the success and error series', () => {
		expect(config.series?.slice(1).map(({ label }) => label)).toStrictEqual([
			'Success spans',
			'Error spans',
		]);
	});

	it('labels steps from 1', () => {
		const values = config.axes?.[0].values as (
			u: unknown,
			splits: number[],
		) => string[];

		expect(values(null, [0, 1])).toStrictEqual(['1', '2']);
	});
});
