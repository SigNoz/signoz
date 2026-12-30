import { buildUrl, readUrl } from 'lib/urlParams/url';

function roundTrip(search: string, hash: string): string {
	return buildUrl('/logs', readUrl({ search, hash }));
}

describe('url parts', () => {
	it('reads the query and the fragment apart', () => {
		const { query, fragment } = readUrl({ search: '?a=1', hash: '#a=2' });

		expect(query.get('a')).toBe('1');
		expect(fragment.get('a')).toBe('2');
	});

	it.each([
		['', ''],
		['?a=1', ''],
		['', '#b=2'],
		['?a=1', '#b=2&c=3'],
		['?a=1', '#section'],
	])('builds the URL it read from "%s%s"', (search, hash) => {
		expect(roundTrip(search, hash)).toBe(`/logs${search}${hash}`);
	});

	it.each(['a=', 'a&b', 'a#b', 'a+b c', '100%', '{"k":"v"}'])(
		'reads back %s from both parts',
		(value) => {
			const params = { p: value };
			const url = new URL(
				buildUrl('/logs', {
					query: new URLSearchParams(params),
					fragment: new URLSearchParams(params),
				}),
				'http://localhost',
			);
			const { query, fragment } = readUrl(url);

			expect(query.get('p')).toBe(value);
			expect(fragment.get('p')).toBe(value);
		},
	);
});
