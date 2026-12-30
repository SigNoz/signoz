import { QueryParams } from 'constants/query';
import { initialQueriesMap } from 'constants/queryBuilder';
import { serialize } from 'lib/compositeQuery/serializer';
import { migrateUrl } from 'lib/urlParams/migrateUrl';

// `pagination` stands in for a fragment param; no param is one yet.
jest.mock('lib/urlParams/constants', () => ({
	...jest.requireActual('lib/urlParams/constants'),
	FRAGMENT_PARAMS: ['pagination'],
	PARAM_FORMATS: {
		compositeQuery: 'compositeQuery',
		variables: 'json',
		viewKey: 'string',
		pagination: 'json',
	},
}));

const LATEST_QUERY = serialize(initialQueriesMap.logs).toString();
const DOUBLE_ENCODED_QUERY = new URLSearchParams({
	compositeQuery: encodeURIComponent(
		serialize(initialQueriesMap.logs).get(QueryParams.compositeQuery) ?? '',
	),
}).toString();

describe('migrateUrl', () => {
	it.each([
		'/logs',
		'/logs?tab=a%20b&utm=1#section',
		`/logs?${LATEST_QUERY}&tab=a&viewKey=%22abc%22#pagination=2`,
		'/logs?viewKey=abc&variables=%7B%22a%22%3A1%7D',
	])('leaves %s unchanged', (source) => {
		expect(migrateUrl(source)).toStrictEqual({
			target: source,
			changed: false,
		});
	});

	it('rewrites a double-encoded composite query to single encoding', () => {
		expect(
			migrateUrl(`/logs?${DOUBLE_ENCODED_QUERY}&tab=a#section`),
		).toStrictEqual({
			target: `/logs?tab=a&${LATEST_QUERY}#section`,
			changed: true,
		});
	});

	it('rewrites an old format in a fragment param', () => {
		const doubleEncoded = new URLSearchParams({
			pagination: encodeURIComponent('{"a":1}'),
		});

		expect(migrateUrl(`/logs#${doubleEncoded}`).target).toBe(
			'/logs#pagination=%7B%22a%22%3A1%7D',
		);
	});

	it('uses only the string passed in', () => {
		window.history.replaceState(null, '', '/traces?tab=browser#pagination=9');

		expect(migrateUrl('/logs?pagination=2').target).toBe('/logs#pagination=2');

		window.history.replaceState(null, '', '/');
	});

	it('moves a fragment param out of the query', () => {
		expect(migrateUrl('/logs?pagination=2&tab=a').target).toBe(
			'/logs?tab=a#pagination=2',
		);
	});

	it('moves only known query params out of the fragment', () => {
		expect(migrateUrl('/logs?x=1#tab=a&section').target).toBe(
			'/logs?x=1&tab=a#section=',
		);
	});

	it('moves every value of a repeated key', () => {
		expect(migrateUrl('/logs#tab=a&tab=b').target).toBe('/logs?tab=a&tab=b');
	});

	it('keeps the value from the right place when a key is in both', () => {
		expect(
			migrateUrl('/logs?pagination=1&tab=right#pagination=2&tab=wrong').target,
		).toBe('/logs?tab=right#pagination=2');
	});

	it('copies a broken value as it is', () => {
		expect(migrateUrl('/logs?variables=%7Bbroken&pagination=2').target).toBe(
			'/logs?variables=%7Bbroken#pagination=2',
		);
	});
});
