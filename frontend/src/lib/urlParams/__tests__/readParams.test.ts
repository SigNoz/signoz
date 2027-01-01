import { QueryParams } from 'constants/query';
import { initialQueriesMap } from 'constants/queryBuilder';
import { encode } from 'js-base64';
import { serialize } from 'lib/compositeQuery/serializer';
import {
	getMergedSearchParams,
	hasParam,
	readParam,
} from 'lib/urlParams/readParams';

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

const at = (search: string, hash = ''): { search: string; hash: string } => ({
	search,
	hash,
});

describe('URL reads', () => {
	afterEach(() => {
		window.history.replaceState(null, '', '/');
	});

	describe('readParam', () => {
		it('returns null for a missing param', () => {
			expect(readParam(QueryParams.tab, at('?a=1'))).toBeNull();
		});

		it.each(['', '"error"'])('returns plain text %p as is', (value) => {
			const search = `?tab=${encodeURIComponent(value)}`;

			expect(readParam(QueryParams.tab, at(search))).toBe(value);
		});

		it.each([
			[QueryParams.variables, '{"a":1}', { a: 1 }],
			[QueryParams.resourceAttributes, encode('[1]'), [1]],
			[QueryParams.viewKey, '"abc"', 'abc'],
		] as const)('decodes %s', (name, raw, value) => {
			const search = `?${new URLSearchParams({ [name]: raw })}`;

			expect(readParam(name, at(search))).toStrictEqual(value);
		});

		it('decodes a composite query', () => {
			const search = `?${serialize(initialQueriesMap.logs)}`;

			expect(readParam(QueryParams.compositeQuery, at(search))).toStrictEqual(
				JSON.parse(JSON.stringify(initialQueriesMap.logs)),
			);
		});

		it.each([
			QueryParams.compositeQuery,
			QueryParams.variables,
			QueryParams.resourceAttributes,
		])('returns null for a broken %s', (name) => {
			expect(readParam(name, at(`?${name}=%7Bbroken`))).toBeNull();
		});

		it('reads a query param only from the query', () => {
			expect(readParam(QueryParams.tab, at('', '#tab=a'))).toBeNull();
		});

		it('reads a fragment param only from the fragment', () => {
			expect(
				readParam(QueryParams.pagination, at('?pagination=1', '#pagination=2')),
			).toBe('2');
			expect(readParam(QueryParams.pagination, at('?pagination=1'))).toBeNull();
		});

		it("reads the browser's location by default", () => {
			window.history.replaceState(null, '', '/logs?tab=a#pagination=2');

			expect(readParam(QueryParams.tab)).toBe('a');
			expect(readParam(QueryParams.pagination)).toBe('2');
		});
	});

	describe('hasParam', () => {
		it('is false for a missing param', () => {
			expect(hasParam(QueryParams.tab, at('?a=1'))).toBe(false);
		});

		it.each([
			[QueryParams.tab, '?tab='],
			[QueryParams.variables, '?variables=%7Bbroken'],
			[QueryParams.compositeQuery, '?compositeQuery=%7Bbroken'],
		])('is true for %s in %s', (name, search) => {
			expect(hasParam(name, at(search))).toBe(true);
		});

		it('is false for an empty composite query', () => {
			expect(hasParam(QueryParams.compositeQuery, at('?compositeQuery='))).toBe(
				false,
			);
		});

		it('looks only where the param belongs', () => {
			expect(hasParam(QueryParams.tab, at('', '#tab=a'))).toBe(false);
			expect(hasParam(QueryParams.pagination, at('?pagination=1'))).toBe(false);
		});
	});

	describe('getMergedSearchParams', () => {
		it('returns the query and fragment params as the URL holds them', () => {
			const merged = getMergedSearchParams(at('?viewKey=%22abc%22', '#tab=a'));

			expect([...merged]).toStrictEqual([
				['viewKey', '"abc"'],
				['tab', 'a'],
			]);
		});

		it('takes a key in both from the place it belongs', () => {
			const merged = getMergedSearchParams(
				at('?pagination=1&tab=query', '#pagination=2&pagination=3&tab=fragment'),
			);

			expect(merged.getAll('pagination')).toStrictEqual(['2', '3']);
			expect(merged.getAll('tab')).toStrictEqual(['query']);
		});

		it('keeps a param found only in the wrong place', () => {
			const merged = getMergedSearchParams(at('?pagination=1', '#tab=a'));

			expect(merged.toString()).toBe('pagination=1&tab=a');
		});

		it('returns nothing for a URL with no params', () => {
			expect(getMergedSearchParams(at('')).toString()).toBe('');
		});

		it("reads the browser's location by default", () => {
			window.history.replaceState(null, '', '/logs?tab=a#pagination=2');

			expect(getMergedSearchParams().toString()).toBe('tab=a&pagination=2');
		});
	});
});
