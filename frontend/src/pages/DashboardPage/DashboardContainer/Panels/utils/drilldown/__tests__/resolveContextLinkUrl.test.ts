import { deserialize } from 'lib/compositeQuery/serializer';
import { readUrl } from 'lib/urlParams/url';
import { COPIED_EXPLORER_URLS, typeQueryParam } from 'tests/explorer-urls';

import { resolveContextLinkUrl } from '../resolveContextLinkUrl';

describe('resolveContextLinkUrl', () => {
	const vars = { timestamp_start: '1720512000000', service_name: 'frontend' };

	it('resolves a variable in the base URL path', () => {
		expect(
			resolveContextLinkUrl('https://google.com/{{timestamp_start}}', vars),
		).toBe('https://google.com/1720512000000');
	});

	it('resolves variables in query params', () => {
		expect(
			resolveContextLinkUrl('https://x.com/d?service={{service_name}}', vars),
		).toBe('https://x.com/d?service=frontend');
	});

	// Regression: a literal `%` must not abort resolution of the base-URL variable.
	it('keeps resolving when a param value contains a literal %', () => {
		expect(
			resolveContextLinkUrl(
				'https://google.com/{{timestamp_start}}?name=95%',
				vars,
			),
		).toBe('https://google.com/1720512000000?name=95%25');
	});

	it('resolves both a base-URL variable and a param variable together', () => {
		expect(
			resolveContextLinkUrl(
				'https://x.com/{{service_name}}?ts={{timestamp_start}}',
				vars,
			),
		).toBe('https://x.com/frontend?ts=1720512000000');
	});

	it('leaves an unknown variable token untouched', () => {
		expect(resolveContextLinkUrl('https://x.com/{{unknown}}', vars)).toBe(
			'https://x.com/{{unknown}}',
		);
	});

	it('returns the base URL unchanged when there is no query string', () => {
		expect(resolveContextLinkUrl('https://x.com/plain', vars)).toBe(
			'https://x.com/plain',
		);
	});

	it('decodes double-encoded param values before resolving', () => {
		expect(
			resolveContextLinkUrl(
				'https://x.com/d?ts=%257B%257Btimestamp_start%257D%257D',
				vars,
			),
		).toBe('https://x.com/d?ts=1720512000000');
	});

	it('resolves variables in fragment params', () => {
		expect(resolveContextLinkUrl('/logs?a=1#q={{service_name}}', vars)).toBe(
			'/logs?a=1#q=frontend',
		);
	});

	it.each([
		'https://x.com/#/d/{{service_name}}',
		'https://x.com/docs#{{service_name}}',
		'https://x.com/docs#:~:text={{service_name}}',
	])('leaves the fragment of %s in place', (url) => {
		expect(resolveContextLinkUrl(url, vars)).toBe(
			url.replace('{{service_name}}', 'frontend'),
		);
	});

	it.each(COPIED_EXPLORER_URLS)(
		'keeps $filter of an explorer URL written by $writer',
		({ url, query }) => {
			const resolved = resolveContextLinkUrl(
				typeQueryParam(url, 'env={{service_name}}'),
				vars,
			);
			const link = readUrl(new URL(resolved, 'http://localhost'));

			expect(deserialize(link)).toStrictEqual(query);
			expect(link.query.get('env')).toBe('frontend');
		},
	);
});
