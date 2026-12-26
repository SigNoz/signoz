import { jsonAdapter } from 'lib/compositeQuery/adapters/json';
import { COMPOSITE_QUERY_KEY } from 'lib/compositeQuery/constants';
import type {
	CompositeQueryAdapter,
	SerializedQuery,
} from 'lib/compositeQuery/types';

// The first adapter writes; the first one that matches reads.
const ADAPTERS: CompositeQueryAdapter[] = [jsonAdapter];

function adapterFor(
	params: URLSearchParams,
): CompositeQueryAdapter | undefined {
	return ADAPTERS.find((adapter) => adapter.matches(params));
}

export function serialize(query: SerializedQuery): URLSearchParams {
	return ADAPTERS[0].encode(query);
}

/**
 * Reads the query from the URL params, or null when it is missing or invalid.
 *
 * Returns it exactly as it was written: a link can leave out blocks or carry
 * legacy fields. To load it in the query builder use `useGetCompositeQueryParam`,
 * which repairs both.
 */
export function deserialize(params: URLSearchParams): SerializedQuery | null {
	return adapterFor(params)?.decode(params) ?? null;
}

/** Whether the params hold a query, even one that cannot be decoded. */
export function hasSerializedQuery(params: URLSearchParams): boolean {
	return adapterFor(params) !== undefined;
}

/** Replaces the query in `target`, keeping every other param. */
export function applySerializedParams(
	source: URLSearchParams,
	target: URLSearchParams,
): void {
	clearSerializedParams(target);
	source.forEach((value, key) => target.set(key, value));
}

/**
 * Removes every param the serialized query uses. Encoding the query again finds
 * them, since an adapter can spread a query over keys that depend on its content.
 */
export function clearSerializedParams(target: URLSearchParams): void {
	const adapter = adapterFor(target);
	const query = adapter?.decode(target);
	if (adapter && query) {
		adapter.encode(query).forEach((_value, key) => target.delete(key));
	}
	target.delete(COMPOSITE_QUERY_KEY);
}

/** `serialize` as a plain record, for callers that build a params object. */
export function serializeToParams(
	query: SerializedQuery,
): Record<string, string> {
	return Object.fromEntries(serialize(query));
}
