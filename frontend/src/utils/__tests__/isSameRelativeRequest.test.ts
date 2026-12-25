import { isSameRelativeRequest } from '../isSameRelativeRequest';

const HOUR = 3_600_000;
const key = (
	end: number,
	{ range = '1h', length = HOUR, limit = 10, id = 'a' } = {},
): unknown[] => ['query', range, { id, limit }, end - length, end];

describe('isSameRelativeRequest', () => {
	it('matches the same query and range at a later moment, whatever its ids', () => {
		expect(
			isSameRelativeRequest(key(9 * HOUR), key(10 * HOUR, { id: 'b' })),
		).toBe(true);
	});

	it('does not match another query', () => {
		expect(
			isSameRelativeRequest(key(9 * HOUR), key(10 * HOUR, { limit: 20 })),
		).toBe(false);
	});

	it('does not match another range', () => {
		expect(
			isSameRelativeRequest(key(9 * HOUR), key(10 * HOUR, { range: '6h' })),
		).toBe(false);
	});

	it('does not match a window of another length under the same label', () => {
		expect(
			isSameRelativeRequest(key(9 * HOUR), key(10 * HOUR, { length: HOUR / 2 })),
		).toBe(false);
	});

	it('does not match two custom ranges', () => {
		const range = 'custom';
		expect(
			isSameRelativeRequest(key(9 * HOUR, { range }), key(10 * HOUR, { range })),
		).toBe(false);
	});
});
