import { deserialize } from 'lib/compositeQuery/serializer';
import { readUrl } from 'lib/urlParams/url';
import { COPIED_EXPLORER_URLS } from 'tests/explorer-urls';

import { processContextLinks } from '../utils';

const VARIABLES = { service_name: 'frontend' };

const resolve = (url: string): string =>
	processContextLinks([{ id: 'link', label: 'Logs', url }], VARIABLES)[0].url;

describe('processContextLinks', () => {
	it.each(COPIED_EXPLORER_URLS)(
		'keeps $filter of an explorer URL written by $writer',
		({ url, query }) => {
			const resolved = resolve(`${url}&env={{service_name}}`);
			const parts = readUrl(new URL(resolved, 'http://localhost'));

			expect(deserialize(parts)).toStrictEqual(query);
			expect(parts.query.get('env')).toBe('frontend');
		},
	);

	it('resolves the variables of a URL with a literal %', () => {
		expect(resolve('https://example.com/{{service_name}}?load=95%')).toBe(
			'https://example.com/frontend?load=95%25',
		);
	});
});
