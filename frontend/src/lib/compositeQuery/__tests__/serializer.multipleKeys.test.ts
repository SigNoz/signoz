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
import type { UrlParts } from 'lib/urlParams/types';
import { buildUrl } from 'lib/urlParams/url';

// Writes one param per block, so the keys depend on the query.
jest.mock('lib/compositeQuery/adapters/hash', () => {
	const ownKeys = ({ query }: UrlParts): string[] =>
		[...query.keys()].filter((key) => key.startsWith('q.'));

	const hashAdapter: CompositeQueryAdapter = {
		name: 'one-key-per-block',
		encode: (query) => ({
			query: new URLSearchParams(
				Object.entries(query).map(([key, value]) => [
					`q.${key}`,
					JSON.stringify(value),
				]),
			),
			fragment: new URLSearchParams(),
		}),
		matches: (url) => ownKeys(url).length > 0,
		decode: (url) =>
			Object.fromEntries(
				ownKeys(url).map((key) => [
					key.slice(2),
					JSON.parse(url.query.get(key) ?? ''),
				]),
			),
		clear: (url) => ownKeys(url).forEach((key) => url.query.delete(key)),
	};
	return { hashAdapter };
});

const WITH_UNIT: SerializedQuery = { id: 'a', unit: 'ms' };
const WITHOUT_UNIT: SerializedQuery = { id: 'b' };

const partsOf = (query: SerializedQuery): UrlParts => {
	const url: UrlParts = {
		query: new URLSearchParams({ panelTypes: 'list' }),
		fragment: new URLSearchParams(),
	};
	applySerializedParams(serialize(query), url);
	return url;
};

const urlOf = (query: SerializedQuery): URL =>
	new URL(buildUrl('/logs', partsOf(query)), 'http://localhost');

describe('a query spread over keys that depend on its content', () => {
	it('drops the keys only the previous query used', () => {
		const url = partsOf(WITH_UNIT);

		applySerializedParams(serialize(WITHOUT_UNIT), url);

		expect(deserialize(url)).toStrictEqual(WITHOUT_UNIT);
		expect(url.query.get('panelTypes')).toBe('list');
	});

	it('clears every key of the query', () => {
		const url = partsOf(WITH_UNIT);

		clearSerializedParams(url);

		expect(buildUrl('/logs', url)).toBe('/logs?panelTypes=list');
	});

	it('compares URLs by the query and not by its keys', () => {
		const url = urlOf(WITH_UNIT);

		expect(areUrlsEffectivelySame(url, urlOf({ ...WITH_UNIT, id: 'c' }))).toBe(
			true,
		);
		expect(areUrlsEffectivelySame(url, urlOf(WITHOUT_UNIT))).toBe(false);
	});
});
