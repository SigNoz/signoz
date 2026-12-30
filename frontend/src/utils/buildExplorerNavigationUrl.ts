import { serialize } from 'lib/compositeQuery/serializer';
import { buildUrl } from 'lib/urlParams/url';
import { Query } from 'types/api/queryBuilder/queryBuilderData';

/**
 * Builds an explorer URL the same way `redirectWithQueryBuilderData` does —
 * without inheriting stale query params from the current page's `urlQuery`.
 */
export function buildExplorerNavigationUrl(
	route: string,
	query: Query,
	searchParams: Record<string, unknown>,
): string {
	const url = serialize(query);
	Object.entries(searchParams).forEach(([key, value]) => {
		url.query.set(key, JSON.stringify(value));
	});
	return buildUrl(route, url);
}
