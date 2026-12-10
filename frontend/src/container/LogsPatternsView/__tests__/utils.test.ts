import {
	addPatternToExpression,
	patternToBodyLike,
	formatPatternShare,
	getPatternsTimeRange,
	getTrendSeries,
} from '../utils';

const MS_TO_NS = 1_000_000;

describe('getPatternsTimeRange', () => {
	it('picks the smallest step that keeps the trend within 60 steps', () => {
		expect(getPatternsTimeRange(0, 3_600_000 * MS_TO_NS)).toStrictEqual({
			startMs: 0,
			endMs: 3_600_000,
			stepSeconds: 60,
		});
		expect(getPatternsTimeRange(0, 3_601_000 * MS_TO_NS).stepSeconds).toBe(61);
	});
});

describe('getTrendSeries', () => {
	it('fills the steps the server left out with zero', () => {
		const range = { startMs: 1000, endMs: 1000 + 4 * 60_000, stepSeconds: 60 };

		expect(
			getTrendSeries(
				[
					{ timestamp: 1000 + 60_000, count: 5 },
					{ timestamp: 1000 + 3 * 60_000, count: 2 },
				],
				range,
			),
		).toStrictEqual([
			[1000, 61_000, 121_000, 181_000],
			[0, 5, 0, 2],
		]);
	});

	it('returns a flat line for a pattern without a trend', () => {
		const range = { startMs: 0, endMs: 120_000, stepSeconds: 60 };

		expect(getTrendSeries(null, range)).toStrictEqual([
			[0, 60_000],
			[0, 0],
		]);
	});
});

describe('formatPatternShare', () => {
	it('keeps a tiny share from reading as zero', () => {
		expect(formatPatternShare(0.02)).toBe('<0.1%');
		expect(formatPatternShare(12.345)).toBe('12.3%');
	});
});

describe('addPatternToExpression', () => {
	it('sets the pattern filter when there is no expression', () => {
		expect(addPatternToExpression('  ', 'auth <*>')).toBe("pattern('auth <*>')");
	});

	it('escapes backslashes and single quotes in the template', () => {
		expect(addPatternToExpression('', "it's C:\\tmp")).toBe(
			"pattern('it\\'s C:\\\\tmp')",
		);
	});

	it('keeps an OR expression grouped under the added AND', () => {
		expect(addPatternToExpression("a = '1' OR b = '2'", 'x')).toBe(
			"(a = '1' OR b = '2') AND pattern('x')",
		);
	});
});

describe('patternToBodyLike', () => {
	it('turns each <*> into % and escapes LIKE wildcards in the text', () => {
		expect(patternToBodyLike('GET <*> 100%_done C:\\x <*>')).toBe(
			'GET % 100\\%\\_done C:\\\\x %',
		);
	});
});

describe('addPatternToExpression in body mode', () => {
	it('adds a body LIKE filter instead of pattern()', () => {
		expect(addPatternToExpression("a = '1'", "auth <*> it's", 'body')).toBe(
			"a = '1' AND body LIKE 'auth % it\\'s'",
		);
	});
});
