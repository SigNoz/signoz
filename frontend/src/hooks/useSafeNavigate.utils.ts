import { deserialize } from 'lib/compositeQuery/serializer';
import { COMPOSITE_QUERY_KEY } from 'lib/compositeQuery/constants';
import { isEqual, omit } from 'lodash-es';

/**
 * Compares the decoded queries, since the same query can be written with another
 * encoding or another volatile `id`. Falls back to the raw values when either one
 * cannot be decoded.
 */
const compositeQueriesEqual = (
	params1: URLSearchParams,
	params2: URLSearchParams,
): boolean => {
	const query1 = deserialize(params1);
	const query2 = deserialize(params2);

	if (query1 && query2) {
		return isEqual(omit(query1, 'id'), omit(query2, 'id'));
	}

	return params1.get(COMPOSITE_QUERY_KEY) === params2.get(COMPOSITE_QUERY_KEY);
};

export const areUrlsEffectivelySame = (url1: URL, url2: URL): boolean => {
	if (url1.pathname !== url2.pathname) {
		return false;
	}

	const params1 = new URLSearchParams(url1.search);
	const params2 = new URLSearchParams(url2.search);

	if (!compositeQueriesEqual(params1, params2)) {
		return false;
	}

	const otherKeys = new Set(
		[...params1.keys(), ...params2.keys()].filter(
			(key) => key !== COMPOSITE_QUERY_KEY,
		),
	);

	return [...otherKeys].every((key) => params1.get(key) === params2.get(key));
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

	const currentParams = new URLSearchParams(currentUrl.search);
	const targetParams = new URLSearchParams(targetUrl.search);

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
