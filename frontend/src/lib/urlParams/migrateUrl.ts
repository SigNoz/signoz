import { QueryParams } from 'constants/query';
import { isRuntimeParam } from 'lib/urlParams/isRuntimeParam';
import { joinUrl } from 'lib/urlParams/joinUrl';
import { isFragmentParam, isQueryParam } from 'lib/urlParams/placement';
import { adapterFor } from 'lib/urlParams/registry';
import type { MigratedUrl, ParamName } from 'lib/urlParams/types';

function isKnownParam(key: string): key is ParamName {
	return Object.values<string>(QueryParams).includes(key) || isRuntimeParam(key);
}

/** A param that `to` already has is dropped from `from`, not copied. */
function moveParams(
	from: URLSearchParams,
	to: URLSearchParams,
	shouldMove: (key: string) => boolean,
): void {
	const existingKeys = new Set(to.keys());
	// A copy, as deleting while looping over `from` would skip entries.
	const entries = Array.from(from);

	entries.forEach(([key, value]) => {
		if (!shouldMove(key)) {
			return;
		}
		if (!existingKeys.has(key)) {
			to.append(key, value);
		}
		from.delete(key);
	});
}

function rewriteInLatestFormat(params: URLSearchParams): void {
	const names = Array.from(params.keys()).filter(isKnownParam);

	names.forEach((name) => {
		const adapter = adapterFor(name);
		const value = adapter.read(name, params);
		// Broken and plain values stay as they are.
		if (value === null || value === params.get(name)) {
			return;
		}
		adapter.write(name, value, params);
	});
}

/** Ignores key order, which writing a param can change. */
function toSortedString(params: URLSearchParams): string {
	const sorted = new URLSearchParams(params);
	sorted.sort();
	return sorted.toString();
}

/**
 * Rewrites an old link to the latest format. `source` is an app path with its
 * query and fragment, without the install prefix.
 */
export function migrateUrl(source: string): MigratedUrl {
	const { pathname, search, hash } = new URL(source, 'http://localhost');
	const query = new URLSearchParams(search);
	const fragment = new URLSearchParams(hash.slice(1));
	const queryBefore = toSortedString(query);
	const fragmentBefore = toSortedString(fragment);

	moveParams(query, fragment, isFragmentParam);
	// Unknown keys stay, so an anchor like `#section` isn't moved.
	moveParams(fragment, query, (key) => isQueryParam(key) && isKnownParam(key));

	rewriteInLatestFormat(query);
	rewriteInLatestFormat(fragment);

	const changed =
		toSortedString(query) !== queryBefore ||
		toSortedString(fragment) !== fragmentBefore;

	return {
		target: changed ? joinUrl(pathname, query, fragment, hash.slice(1)) : source,
		changed,
	};
}
