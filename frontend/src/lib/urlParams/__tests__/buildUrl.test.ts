import { QueryParams } from 'constants/query';
import { initialQueriesMap } from 'constants/queryBuilder';
import { encode } from 'js-base64';
import { serialize } from 'lib/compositeQuery/serializer';
import type { AppLocation } from 'lib/router/types';
import { buildFreshUrl, buildUrlKeepingParams } from 'lib/urlParams/buildUrl';
import { readParam } from 'lib/urlParams/readParams';

// `pagination` stands in for a fragment param; no param is one yet.
jest.mock('lib/urlParams/constants', () => ({
	...jest.requireActual('lib/urlParams/constants'),
	FRAGMENT_PARAMS: ['pagination'],
	PARAM_FORMATS: {
		compositeQuery: 'compositeQuery',
		variables: 'json',
		resourceAttribute: 'base64Json',
		viewKey: 'string',
	},
}));

const at = (search: string, hash = ''): AppLocation => ({
	pathname: '/logs',
	search,
	hash,
	state: null,
});

const parse = (url: string): URL => new URL(url, 'http://localhost');

describe('URL building', () => {
	afterEach(() => {
		window.history.replaceState(null, '', '/');
	});

	describe('buildFreshUrl', () => {
		it('returns only the pathname without params', () => {
			window.history.replaceState(null, '', '/logs?tab=a#b');

			expect(buildFreshUrl('/traces')).toBe('/traces');
		});

		it('writes each param in its format', () => {
			const url = parse(
				buildFreshUrl('/logs', {
					[QueryParams.tab]: 'a',
					[QueryParams.variables]: 'b',
					[QueryParams.viewKey]: 'c',
					[QueryParams.resourceAttributes]: 'd',
					[QueryParams.compositeQuery]: initialQueriesMap.logs,
				}),
			);

			expect(Object.fromEntries(url.searchParams)).toStrictEqual({
				tab: 'a',
				variables: '"b"',
				viewKey: '"c"',
				resourceAttribute: encode('"d"'),
				compositeQuery: serialize(initialQueriesMap.logs).get('compositeQuery'),
			});
		});

		it('puts fragment params after # and the rest after ?', () => {
			expect(
				buildFreshUrl('/logs', {
					[QueryParams.pagination]: '2',
					[QueryParams.tab]: 'a',
				}),
			).toBe('/logs?tab=a#pagination=2');
		});

		it('skips a null param', () => {
			expect(buildFreshUrl('/logs', { [QueryParams.tab]: null })).toBe('/logs');
		});

		it('writes values that read back the same', () => {
			const value = 'a b&c=d#e+f%20';
			const url = parse(
				buildFreshUrl('/logs', {
					[QueryParams.tab]: value,
					[QueryParams.pagination]: value,
				}),
			);

			expect(readParam(QueryParams.tab, url)).toBe(value);
			expect(readParam(QueryParams.pagination, url)).toBe(value);
		});
	});

	describe('buildUrlKeepingParams', () => {
		it('keeps every current param when none is passed', () => {
			expect(
				buildUrlKeepingParams({}, { location: at('?tab=a&x=1', '#section') }),
			).toBe('/logs?tab=a&x=1#section');
		});

		it('changes only the params passed and removes null ones', () => {
			expect(
				buildUrlKeepingParams(
					{ [QueryParams.tab]: 'b', [QueryParams.ruleName]: null },
					{ location: at('?tab=a&ruleName=s&x=1') },
				),
			).toBe('/logs?tab=b&x=1');
		});

		it('keeps a param passed as undefined', () => {
			expect(
				buildUrlKeepingParams(
					{ [QueryParams.tab]: undefined },
					{ location: at('?tab=a') },
				),
			).toBe('/logs?tab=a');
		});

		it('keeps the params on another pathname', () => {
			expect(
				buildUrlKeepingParams({}, { pathname: '/traces', location: at('?tab=a') }),
			).toBe('/traces?tab=a');
		});

		it('replaces the whole composite query', () => {
			const first = buildUrlKeepingParams(
				{ [QueryParams.compositeQuery]: initialQueriesMap.logs },
				{ location: at('?x=1') },
			);
			const second = parse(
				buildUrlKeepingParams(
					{ [QueryParams.compositeQuery]: initialQueriesMap.traces },
					{ location: at(parse(first).search) },
				),
			);

			expect(readParam(QueryParams.compositeQuery, second)).toStrictEqual(
				JSON.parse(JSON.stringify(initialQueriesMap.traces)),
			);
			expect([...second.searchParams.keys()]).toStrictEqual([
				'x',
				'compositeQuery',
			]);
		});

		it('writes a fragment param to the fragment only', () => {
			expect(
				buildUrlKeepingParams(
					{ [QueryParams.pagination]: '2' },
					{ location: at('?pagination=1&tab=a') },
				),
			).toBe('/logs?pagination=1&tab=a#pagination=2');
		});

		it('removes a null fragment param from the fragment only', () => {
			expect(
				buildUrlKeepingParams(
					{ [QueryParams.pagination]: null },
					{ location: at('?pagination=1', '#pagination=2') },
				),
			).toBe('/logs?pagination=1');
		});

		it('leaves an anchor when no fragment param changes', () => {
			expect(
				buildUrlKeepingParams(
					{ [QueryParams.tab]: 'a', [QueryParams.pagination]: null },
					{ location: at('', '#section') },
				),
			).toBe('/logs?tab=a#section');
		});

		it('keeps an anchor as an empty param when adding a fragment param', () => {
			expect(
				buildUrlKeepingParams(
					{ [QueryParams.pagination]: '2' },
					{ location: at('?qp=a', '#x') },
				),
			).toBe('/logs?qp=a#x=&pagination=2');
		});

		it("uses the browser's location by default", () => {
			window.history.replaceState(null, '', '/traces?tab=a#pagination=2');

			expect(buildUrlKeepingParams({ [QueryParams.ruleName]: 's' })).toBe(
				'/traces?tab=a&ruleName=s#pagination=2',
			);
		});
	});
});
