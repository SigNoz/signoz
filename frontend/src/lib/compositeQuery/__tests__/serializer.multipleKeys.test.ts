import { areUrlsEffectivelySame } from 'hooks/useSafeNavigate.utils';
import {
	applySerializedParams,
	clearSerializedParams,
	deserialize,
	serialize,
} from 'lib/compositeQuery/serializer';
import type {
	CompositeQueryAdapter,
	SerializedQuery,
} from 'lib/compositeQuery/types';

// Writes one param per block, so the keys depend on the query.
jest.mock('lib/compositeQuery/adapters/json', () => {
	const jsonAdapter: CompositeQueryAdapter = {
		name: 'one-key-per-block',
		encode: (query) =>
			new URLSearchParams(
				Object.entries(query).map(([key, value]) => [
					`q.${key}`,
					JSON.stringify(value),
				]),
			),
		matches: (params) => [...params.keys()].some((key) => key.startsWith('q.')),
		decode: (params) =>
			Object.fromEntries(
				[...params]
					.filter(([key]) => key.startsWith('q.'))
					.map(([key, value]) => [key.slice(2), JSON.parse(value)]),
			),
	};
	return { jsonAdapter };
});

const WITH_UNIT: SerializedQuery = { id: 'a', unit: 'ms' };
const WITHOUT_UNIT: SerializedQuery = { id: 'b' };

const paramsOf = (query: SerializedQuery): URLSearchParams => {
	const params = new URLSearchParams({ panelTypes: 'list' });
	applySerializedParams(serialize(query), params);
	return params;
};

const urlOf = (query: SerializedQuery): URL =>
	new URL(`http://localhost/logs?${paramsOf(query)}`);

describe('a query spread over keys that depend on its content', () => {
	it('drops the keys only the previous query used', () => {
		const params = paramsOf(WITH_UNIT);

		applySerializedParams(serialize(WITHOUT_UNIT), params);

		expect(deserialize(params)).toStrictEqual(WITHOUT_UNIT);
		expect(params.get('panelTypes')).toBe('list');
	});

	it('clears every key of the query', () => {
		const params = paramsOf(WITH_UNIT);

		clearSerializedParams(params);

		expect(params.toString()).toBe('panelTypes=list');
	});

	it('compares URLs by the query and not by its keys', () => {
		const url = urlOf(WITH_UNIT);

		expect(areUrlsEffectivelySame(url, urlOf({ ...WITH_UNIT, id: 'c' }))).toBe(
			true,
		);
		expect(areUrlsEffectivelySame(url, urlOf(WITHOUT_UNIT))).toBe(false);
	});
});
