import { QueryParams } from 'constants/query';
import { stringAdapter } from 'lib/urlParams/adapters/string';

jest.mock('lib/urlParams/constants', () => ({
	PARAM_FORMATS: { viewKey: 'string' },
}));

const NAME = QueryParams.viewKey;

describe('stringAdapter', () => {
	it('matches only params with the format', () => {
		expect(stringAdapter.matches(NAME)).toBe(true);
		expect(stringAdapter.matches(QueryParams.tab)).toBe(false);
	});

	it('writes the value quoted', () => {
		const params = new URLSearchParams();

		stringAdapter.write(NAME, 'abc', params);

		expect(params.get(NAME)).toBe('"abc"');
	});

	it.each(['abc', '"abc"'])('reads %p as abc', (raw) => {
		const params = new URLSearchParams({ [NAME]: raw });

		expect(stringAdapter.read(NAME, params)).toBe('abc');
	});

	it.each(['123', '{"a":1}', 'null', '100%', '%22abc%22', ''])(
		'reads %p as it is',
		(raw) => {
			const params = new URLSearchParams({ [NAME]: raw });

			expect(stringAdapter.read(NAME, params)).toBe(raw);
		},
	);
});
