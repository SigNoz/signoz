import { QueryParams } from 'constants/query';
import { initialQueriesMap } from 'constants/queryBuilder';
import { serialize } from 'lib/compositeQuery/serializer';
import type { SerializedQuery } from 'lib/compositeQuery/types';
import { buildFreshUrl, buildUrlKeepingParams } from 'lib/urlParams/buildUrl';
import { migrateUrl } from 'lib/urlParams/migrateUrl';
import { hasParam, readParam } from 'lib/urlParams/readParams';
import { addBaseTag, removeBaseTags } from 'tests/baseTag';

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

const QUERY: SerializedQuery = JSON.parse(
	JSON.stringify(initialQueriesMap.logs),
);
const DOUBLE_ENCODED_QUERY = new URLSearchParams({
	compositeQuery: encodeURIComponent(
		serialize(initialQueriesMap.logs).get(QueryParams.compositeQuery) ?? '',
	),
}).toString();
const OLD_URL = `/logs?${DOUBLE_ENCODED_QUERY}&pagination=2#tab=a`;

const parse = (url: string): URL => new URL(url, 'http://localhost');

const PARAMS = {
	[QueryParams.compositeQuery]: initialQueriesMap.logs,
	[QueryParams.variables]: 'a b',
	[QueryParams.resourceAttributes]: 'c',
	[QueryParams.viewKey]: 'abc',
	[QueryParams.tab]: '"d"',
	[QueryParams.pagination]: '2',
};

function expectParams(url: URL, tab: string): void {
	expect(readParam(QueryParams.compositeQuery, url)).toStrictEqual(QUERY);
	expect(readParam(QueryParams.variables, url)).toBe('a b');
	expect(readParam(QueryParams.resourceAttributes, url)).toBe('c');
	expect(readParam(QueryParams.viewKey, url)).toBe('abc');
	expect(readParam(QueryParams.tab, url)).toBe(tab);
	expect(readParam(QueryParams.pagination, url)).toBe('2');
}

describe('URL layer combinations', () => {
	afterEach(() => {
		removeBaseTags();
		window.history.replaceState(null, '', '/');
	});

	it('reads the same composite query before and after migrating', () => {
		const source = `/logs?${DOUBLE_ENCODED_QUERY}`;
		const { target } = migrateUrl(source);

		expect(readParam(QueryParams.compositeQuery, parse(source))).toStrictEqual(
			QUERY,
		);
		expect(readParam(QueryParams.compositeQuery, parse(target))).toStrictEqual(
			QUERY,
		);
		expect(target.length).toBeLessThan(source.length);
	});

	it.each([
		[QueryParams.pagination, '/logs?pagination=2'],
		[QueryParams.tab, '/logs#tab=2'],
	])('reads a misplaced %s only after migrating', (name, source) => {
		expect(readParam(name, parse(source))).toBeNull();
		expect(readParam(name, parse(migrateUrl(source).target))).toBe('2');
	});

	it('reads a broken value the same after migrating', () => {
		const source = '/logs?compositeQuery=%7Bbroken&pagination=2';
		const target = migrateUrl(source).target;

		[parse(source), parse(target)].forEach((url) => {
			expect(url.search).toContain('compositeQuery=%7Bbroken');
			expect(hasParam(QueryParams.compositeQuery, url)).toBe(true);
			expect(readParam(QueryParams.compositeQuery, url)).toBeNull();
		});
	});

	it('reads back every format from a built URL', () => {
		expectParams(parse(buildFreshUrl('/logs', PARAMS)), '"d"');
	});

	it('keeps the other params readable when one changes', () => {
		const { pathname, search, hash } = parse(buildFreshUrl('/logs', PARAMS));
		const url = buildUrlKeepingParams(
			{ [QueryParams.tab]: 'e' },
			{ location: { pathname, search, hash, state: null } },
		);

		expectParams(parse(url), 'e');
	});

	it('changes nothing on a second migration', () => {
		const { target } = migrateUrl(OLD_URL);

		expect(migrateUrl(target)).toStrictEqual({ target, changed: false });
	});

	it('keeps old params and reads new ones after migrating', () => {
		const { pathname, search, hash } = parse(migrateUrl(OLD_URL).target);
		const url = parse(
			buildUrlKeepingParams(
				{ [QueryParams.viewKey]: 'abc' },
				{ location: { pathname, search, hash, state: null } },
			),
		);

		expect(readParam(QueryParams.viewKey, url)).toBe('abc');
		expect(readParam(QueryParams.tab, url)).toBe('a');
		expect(readParam(QueryParams.pagination, url)).toBe('2');
	});

	it.each([
		['buildFreshUrl', (): string => buildFreshUrl('/logs', PARAMS)],
		[
			'buildUrlKeepingParams',
			(): string =>
				buildUrlKeepingParams(PARAMS, {
					location: {
						pathname: '/logs',
						search: '?utm=1',
						hash: '',
						state: null,
					},
				}),
		],
	])('does not migrate a URL from %s', (_name, build) => {
		const source = build();

		expect(migrateUrl(source)).toStrictEqual({
			target: source,
			changed: false,
		});
	});

	it('neither has nor reads a removed param', () => {
		const url = parse(
			buildUrlKeepingParams(
				{ [QueryParams.tab]: null },
				{
					location: {
						pathname: '/logs',
						search: '?tab=a&viewKey=abc',
						hash: '',
						state: null,
					},
				},
			),
		);

		expect(hasParam(QueryParams.tab, url)).toBe(false);
		expect(readParam(QueryParams.tab, url)).toBeNull();
		expect(readParam(QueryParams.viewKey, url)).toBe('abc');
	});

	it('adds the install prefix once', () => {
		addBaseTag('/signoz/');
		window.history.replaceState(null, '', '/signoz/logs?tab=a');

		jest.isolateModules(() => {
			/* oxlint-disable typescript-eslint/no-require-imports, typescript-eslint/no-var-requires */
			const build: typeof import('lib/urlParams/buildUrl') = require('lib/urlParams/buildUrl');
			const {
				withBasePath,
			}: typeof import('utils/basePath') = require('utils/basePath');
			/* oxlint-enable typescript-eslint/no-require-imports, typescript-eslint/no-var-requires */
			const url = build.buildUrlKeepingParams();

			expect(url).toBe('/logs?tab=a');
			expect(build.buildFreshUrl('/logs')).toBe('/logs');
			window.history.replaceState(null, '', withBasePath(url));
		});

		expect(window.location.pathname).toBe('/signoz/logs');
		expect(readParam(QueryParams.tab)).toBe('a');
	});
});
