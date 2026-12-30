import {
	clearSerializedParams,
	deserialize,
} from 'lib/compositeQuery/serializer';
import { toFlatParams } from 'lib/urlParams/fragmentKey';
import { readUrl } from 'lib/urlParams/url';
import { isEqual, omit } from 'lodash-es';

/**
 * Compares the decoded queries, since the same query can be written with another
 * encoding or another volatile `id`. Falls back to the raw values when either one
 * cannot be decoded.
 */
export const areUrlsEffectivelySame = (url1: URL, url2: URL): boolean => {
	if (url1.pathname !== url2.pathname) {
		return false;
	}

	const parts1 = readUrl(url1);
	const parts2 = readUrl(url2);
	const query1 = deserialize(parts1);
	const query2 = deserialize(parts2);

	if (query1 && query2) {
		if (!isEqual(omit(query1, 'id'), omit(query2, 'id'))) {
			return false;
		}
		clearSerializedParams(parts1);
		clearSerializedParams(parts2);
	}

	const params1 = toFlatParams(parts1);
	const params2 = toFlatParams(parts2);
	const keys = new Set([...params1.keys(), ...params2.keys()]);

	return [...keys].every((key) => params1.get(key) === params2.get(key));
};

/**
 * Determines if this navigation is adding default/initial parameters
 * Returns true if:
 * 1. We're staying on the same page (same pathname)
 * 2. Either:
 *    - Current URL has no params and target URL has params, or
 *    - Target URL has new params that didn't exist in current URL
 */
export const isDefaultNavigation = (
	currentUrl: URL,
	targetUrl: URL,
): boolean => {
	// Different pathnames means it's not a default navigation
	if (currentUrl.pathname !== targetUrl.pathname) {
		return false;
	}

	const currentParams = toFlatParams(readUrl(currentUrl));
	const targetParams = toFlatParams(readUrl(targetUrl));

	// Case 1: Clean URL getting params for the first time
	if (!currentParams.toString() && targetParams.toString()) {
		return true;
	}

	// Case 2: Check for new params that didn't exist before
	const currentKeys = new Set(currentParams.keys());
	const targetKeys = new Set(targetParams.keys());

	// Find keys that exist in target but not in current
	const newKeys = [...targetKeys].filter((key) => !currentKeys.has(key));

	return newKeys.length > 0;
};
