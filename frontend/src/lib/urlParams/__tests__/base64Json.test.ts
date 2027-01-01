import { QueryParams } from 'constants/query';
import { encode } from 'js-base64';
import { base64JsonAdapter } from 'lib/urlParams/adapters/base64Json';

jest.mock('lib/urlParams/constants', () => ({
	PARAM_FORMATS: { resourceAttribute: 'base64Json' },
}));

const NAME = QueryParams.resourceAttributes;
const VALUE = [{ tagKey: 'service', tagValue: ['héllo 世界 >?'] }];

describe('base64JsonAdapter', () => {
	it('matches only params with the format', () => {
		expect(base64JsonAdapter.matches(NAME)).toBe(true);
		expect(base64JsonAdapter.matches(QueryParams.tab)).toBe(false);
	});

	it('writes and reads back the same value', () => {
		const params = new URLSearchParams();

		base64JsonAdapter.write(NAME, VALUE, params);

		expect(
			base64JsonAdapter.read(NAME, new URLSearchParams(params.toString())),
		).toStrictEqual(VALUE);
	});

	it('reads a link written by the app today', () => {
		const params = new URLSearchParams({
			[NAME]: encode(JSON.stringify(VALUE)),
		});

		expect(base64JsonAdapter.read(NAME, params)).toStrictEqual(VALUE);
	});

	it.each(['a', '!!!', encode('{broken'), ''])('reads %p as null', (raw) => {
		const params = new URLSearchParams({ [NAME]: raw });

		expect(base64JsonAdapter.read(NAME, params)).toBeNull();
	});
});
