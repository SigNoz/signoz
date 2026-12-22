import { resolveScaleFormat } from '../scaleFormat';

const FALLBACK = { unit: 'reqps', decimalPrecision: 2 } as const;

describe('resolveScaleFormat', () => {
	it("prefers the scale's own unit and decimals", () => {
		expect(
			resolveScaleFormat(
				{ 'y:lat': { unit: 'ms', decimalPrecision: 0 } },
				'y:lat',
				FALLBACK,
			),
		).toStrictEqual({ unit: 'ms', decimalPrecision: 0 });
	});

	it('keeps a listed scale unitless, falling back on decimals only', () => {
		expect(
			resolveScaleFormat({ 'y:count': {} }, 'y:count', FALLBACK),
		).toStrictEqual({ unit: undefined, decimalPrecision: 2 });
	});

	it('takes the whole fallback for a scale that is not listed', () => {
		expect(resolveScaleFormat({}, 'y:lat', FALLBACK)).toBe(FALLBACK);
		expect(resolveScaleFormat(undefined, undefined, FALLBACK)).toBe(FALLBACK);
	});
});
