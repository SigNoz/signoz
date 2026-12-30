import { initialQueriesMap } from 'constants/queryBuilder';
import { COMPOSITE_QUERY_KEY } from 'lib/compositeQuery/constants';
import { hashAdapter } from 'lib/compositeQuery/adapters/hash';
import { jsonAdapter } from 'lib/compositeQuery/adapters/json';
import {
	applySerializedParams,
	clearSerializedParams,
	deserialize,
	hasSerializedQuery,
	serialize,
} from 'lib/compositeQuery/serializer';
import type { UrlParts } from 'lib/urlParams/types';
import { buildUrl, emptyUrl } from 'lib/urlParams/url';

const CORRUPT = '%7Bnot-json';

const urlWith = (query: Record<string, string> = {}): UrlParts => ({
	query: new URLSearchParams(query),
	fragment: new URLSearchParams(),
});

describe('composite query serializer', () => {
	it('round-trips a query, id included', () => {
		const query = { ...initialQueriesMap.metrics, id: 'query-id' };

		expect(deserialize(serialize(query))).toStrictEqual(query);
	});

	it('returns null for a missing or corrupt query', () => {
		expect(deserialize(urlWith())).toBeNull();
		expect(deserialize(urlWith({ panelTypes: 'list' }))).toBeNull();
		expect(deserialize(urlWith({ [COMPOSITE_QUERY_KEY]: CORRUPT }))).toBeNull();
	});

	it('detects a query even when it is corrupt', () => {
		expect(hasSerializedQuery(serialize(initialQueriesMap.logs))).toBe(true);
		expect(hasSerializedQuery(urlWith({ [COMPOSITE_QUERY_KEY]: CORRUPT }))).toBe(
			true,
		);
		expect(hasSerializedQuery(urlWith({ panelTypes: 'list' }))).toBe(false);
	});

	it('replaces the query and keeps the other params', () => {
		const url = serialize(initialQueriesMap.logs);
		url.query.set('panelTypes', 'list');
		url.fragment.set('options', '1');

		applySerializedParams(serialize(initialQueriesMap.traces), url);

		expect(deserialize(url)).toStrictEqual(initialQueriesMap.traces);
		expect(url.query.get('panelTypes')).toBe('list');
		expect(url.fragment.get('options')).toBe('1');
	});

	it('writes the query to the fragment', () => {
		const url = serialize(initialQueriesMap.logs);

		expect([...url.query.keys()]).toStrictEqual([]);
		expect([...url.fragment.keys()]).toStrictEqual([COMPOSITE_QUERY_KEY]);
	});

	it.each([hashAdapter, jsonAdapter])('reads a $name link', (adapter) => {
		const url = adapter.encode(initialQueriesMap.logs);

		expect(hasSerializedQuery(url)).toBe(true);
		expect(deserialize(url)).toStrictEqual(initialQueriesMap.logs);
	});

	it('moves the query of an older link to the fragment on the first write', () => {
		const url = jsonAdapter.encode(initialQueriesMap.logs);

		applySerializedParams(serialize(initialQueriesMap.traces), url);

		expect(url.query.has(COMPOSITE_QUERY_KEY)).toBe(false);
		expect(deserialize(url)).toStrictEqual(initialQueriesMap.traces);
	});

	it('reads the fragment when a URL holds both forms', () => {
		const url = emptyUrl();
		url.query = jsonAdapter.encode(initialQueriesMap.logs).query;
		url.fragment = hashAdapter.encode(initialQueriesMap.traces).fragment;

		expect(deserialize(url)).toStrictEqual(initialQueriesMap.traces);
	});

	it.each([JSON.stringify(initialQueriesMap.logs), CORRUPT])(
		'clears the query and keeps the other params',
		(raw) => {
			const url = urlWith({ [COMPOSITE_QUERY_KEY]: raw, panelTypes: 'list' });

			clearSerializedParams(url);

			expect(buildUrl('/logs', url)).toBe('/logs?panelTypes=list');
		},
	);
});
