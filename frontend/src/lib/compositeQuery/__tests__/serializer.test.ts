import { initialQueriesMap } from 'constants/queryBuilder';
import { COMPOSITE_QUERY_KEY } from 'lib/compositeQuery/constants';
import {
	applySerializedParams,
	clearSerializedParams,
	deserialize,
	hasSerializedQuery,
	serialize,
	serializeToParams,
} from 'lib/compositeQuery/serializer';

const CORRUPT = '%7Bnot-json';

describe('composite query serializer', () => {
	it('round-trips a query, id included', () => {
		const query = { ...initialQueriesMap.metrics, id: 'query-id' };

		expect(deserialize(serialize(query))).toStrictEqual(query);
		expect(
			deserialize(new URLSearchParams(serializeToParams(query))),
		).toStrictEqual(query);
	});

	it('returns null for a missing or corrupt query', () => {
		expect(deserialize(new URLSearchParams())).toBeNull();
		expect(deserialize(new URLSearchParams({ panelTypes: 'list' }))).toBeNull();
		expect(
			deserialize(new URLSearchParams({ [COMPOSITE_QUERY_KEY]: CORRUPT })),
		).toBeNull();
	});

	it('detects a query even when it is corrupt', () => {
		expect(hasSerializedQuery(serialize(initialQueriesMap.logs))).toBe(true);
		expect(
			hasSerializedQuery(new URLSearchParams({ [COMPOSITE_QUERY_KEY]: CORRUPT })),
		).toBe(true);
		expect(hasSerializedQuery(new URLSearchParams({ panelTypes: 'list' }))).toBe(
			false,
		);
	});

	it('replaces the query and keeps the other params', () => {
		const params = serialize(initialQueriesMap.logs);
		params.set('panelTypes', 'list');

		applySerializedParams(serialize(initialQueriesMap.traces), params);

		expect(deserialize(params)).toStrictEqual(initialQueriesMap.traces);
		expect(params.get('panelTypes')).toBe('list');
	});

	it.each([JSON.stringify(initialQueriesMap.logs), CORRUPT])(
		'clears the query and keeps the other params',
		(raw) => {
			const params = new URLSearchParams({
				[COMPOSITE_QUERY_KEY]: raw,
				panelTypes: 'list',
			});

			clearSerializedParams(params);

			expect(params.toString()).toBe('panelTypes=list');
		},
	);
});
