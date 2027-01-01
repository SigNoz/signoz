import { QueryParams } from 'constants/query';
import { jsonAdapter } from 'lib/urlParams/adapters/json';

jest.mock('lib/urlParams/constants', () => ({
	...jest.requireActual('lib/urlParams/constants'),
	PARAM_FORMATS: { variables: 'json' },
}));

const NAME = QueryParams.variables;

describe('jsonAdapter', () => {
	it.each([NAME, 'orderBy_row', 'logs_order_by', 'logs_expanded'] as const)(
		'matches %s',
		(name) => {
			expect(jsonAdapter.matches(name)).toBe(true);
		},
	);

	it('does not match a param without the format', () => {
		expect(jsonAdapter.matches(QueryParams.tab)).toBe(false);
	});

	it('writes a value encoded once', () => {
		const params = new URLSearchParams();

		jsonAdapter.write(NAME, { a: '1 %' }, params);

		expect(params.get(NAME)).toBe('{"a":"1 %"}');
	});

	it.each([{ a: [1] }, [1, 2], 5, 'text'])('reads %p', (value) => {
		const params = new URLSearchParams({ [NAME]: JSON.stringify(value) });

		expect(jsonAdapter.read(NAME, params)).toStrictEqual(value);
	});

	it('reads a value encoded twice', () => {
		const params = new URLSearchParams({
			[NAME]: encodeURIComponent('{"a":"b c"}'),
		});

		expect(jsonAdapter.read(NAME, params)).toStrictEqual({ a: 'b c' });
	});

	it.each(['{broken', '100%', ''])('reads %p as null', (raw) => {
		const params = new URLSearchParams({ [NAME]: raw });

		expect(jsonAdapter.read(NAME, params)).toBeNull();
	});
});
