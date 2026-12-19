import { getRangeDuration } from '../rangeDuration';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

describe('getRangeDuration', () => {
	it.each([
		[2 * DAY, { short: '2d', long: '2 days' }],
		[7 * DAY, { short: '1w', long: '1 week' }],
		[10 * DAY, { short: '10d', long: '10 days' }],
		[DAY - 5 * 60 * 1000, { short: '1d', long: '1 day' }],
		[3 * HOUR, { short: '3h', long: '3 hours' }],
		[90 * 60 * 1000, { short: '90m', long: '90 minutes' }],
	])('formats a %d ms range', (durationMs, expected) => {
		expect(getRangeDuration(1_000, 1_000 + durationMs)).toStrictEqual(expected);
	});

	it('returns null for a range under a minute', () => {
		expect(getRangeDuration(0, 30_000)).toBeNull();
	});
});
