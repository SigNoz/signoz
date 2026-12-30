import { hashAdapter } from 'lib/compositeQuery/adapters/hash';
import { jsonAdapter } from 'lib/compositeQuery/adapters/json';
import type {
	CompositeQueryAdapter,
	SerializedQuery,
} from 'lib/compositeQuery/types';
import type { UrlParts } from 'lib/urlParams/types';

// The first adapter writes; the first one that matches reads.
const ADAPTERS: CompositeQueryAdapter[] = [hashAdapter, jsonAdapter];

function adapterFor(url: UrlParts): CompositeQueryAdapter | undefined {
	return ADAPTERS.find((adapter) => adapter.matches(url));
}

/** The query alone in a URL. To add it to other params use `applySerializedParams`. */
export function serialize(query: SerializedQuery): UrlParts {
	return ADAPTERS[0].encode(query);
}

/**
 * Reads the query from the URL, or null when it is missing or invalid.
 *
 * Returns it exactly as it was written: a link can leave out blocks or carry
 * legacy fields. To load it in the query builder use `useGetCompositeQueryParam`,
 * which repairs both.
 */
export function deserialize(url: UrlParts): SerializedQuery | null {
	return adapterFor(url)?.decode(url) ?? null;
}

/** Whether the URL holds a query, even one that cannot be decoded. */
export function hasSerializedQuery(url: UrlParts): boolean {
	return adapterFor(url) !== undefined;
}

/** Replaces the query in `target`, keeping every other param. */
export function applySerializedParams(
	source: UrlParts,
	target: UrlParts,
): void {
	clearSerializedParams(target);
	source.query.forEach((value, key) => target.query.set(key, value));
	source.fragment.forEach((value, key) => target.fragment.set(key, value));
}

/** Removes the query, whichever adapter wrote it. */
export function clearSerializedParams(target: UrlParts): void {
	ADAPTERS.forEach((adapter) => adapter.clear(target));
}
