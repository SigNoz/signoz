import { toFilterValue } from '../utils';

describe('toFilterValue', () => {
	it.each([
		['text', 'a', 'a'],
		['a number', 0, 0],
		['a boolean', false, false],
		['an empty cell', null, undefined],
		['an object', {}, undefined],
	])('takes %s', (_, value, expected) => {
		expect(toFilterValue(value)).toBe(expected);
	});
});
