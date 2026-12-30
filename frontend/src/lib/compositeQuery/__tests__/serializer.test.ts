import { initialQueriesMap } from 'constants/queryBuilder';
import { COMPOSITE_QUERY_KEY } from 'lib/compositeQuery/constants';
import {
	applySerializedParams,
	clearSerializedParams,
	deserialize,
	hasSerializedQuery,
	serialize,
} from 'lib/compositeQuery/serializer';
import type { UrlParts } from 'lib/urlParams/types';
import { buildUrl } from 'lib/urlParams/url';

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

	it.each([JSON.stringify(initialQueriesMap.logs), CORRUPT])(
		'clears the query and keeps the other params',
		(raw) => {
			const url = urlWith({ [COMPOSITE_QUERY_KEY]: raw, panelTypes: 'list' });

			clearSerializedParams(url);

			expect(buildUrl('/logs', url)).toBe('/logs?panelTypes=list');
		},
	);
});
