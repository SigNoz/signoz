import { QueryParams } from 'constants/query';
import { plainAdapter } from 'lib/urlParams/adapters/plain';

const NAME = QueryParams.tab;

describe('plainAdapter', () => {
	it.each([QueryParams.tab, QueryParams.compositeQuery, 'orderBy_row' as const])(
		'matches %s',
		(name) => {
			expect(plainAdapter.matches(name)).toBe(true);
		},
	);

	it.each(['', 'a b&c=d#e', '"error"', '{"a":1}'])(
		'writes and reads %p unchanged',
		(value) => {
			const params = new URLSearchParams();

			plainAdapter.write(NAME, value, params);

			expect(plainAdapter.read(NAME, new URLSearchParams(params.toString()))).toBe(
				value,
			);
		},
	);

	it('reads a missing param as null', () => {
		const params = new URLSearchParams('page=1');

		expect(plainAdapter.read(NAME, params)).toBeNull();
		expect(plainAdapter.has(NAME, params)).toBe(false);
	});

	it('has an empty param', () => {
		expect(plainAdapter.has(NAME, new URLSearchParams('tab='))).toBe(true);
	});

	it('removes only its own key', () => {
		const params = new URLSearchParams('tab=a&page=1');

		plainAdapter.remove(NAME, params);

		expect(params.toString()).toBe('page=1');
	});
});
