import type { Query, QueryClient } from '@tanstack/react-query';
import { isSameRelativeRequest } from 'utils/isSameRelativeRequest';

import type { RelativeRequest } from './types';

const PREFETCH_MAX_AGE_MS = 10_000;

function findPrefetch(
	queryClient: QueryClient,
	queryKey: unknown[],
): Query | undefined {
	const oldestStart = Date.now() - PREFETCH_MAX_AGE_MS;
	const [prefetch] = queryClient.getQueryCache().findAll({
		predicate: ({ meta, state, queryKey: prefetchedKey }) =>
			typeof meta?.prefetchedAt === 'number' &&
			meta.prefetchedAt >= oldestStart &&
			state.status !== 'error' &&
			isSameRelativeRequest(queryKey, prefetchedKey),
	});
	return prefetch;
}

/** Requests a relative range before the page that shows it computes its window. */
export async function prefetchRelativeRequest<T>({
	queryClient,
	queryKey,
	queryFn,
}: RelativeRequest<T>): Promise<void> {
	if (findPrefetch(queryClient, queryKey)) {
		return;
	}
	await queryClient.prefetchQuery({
		queryKey,
		queryFn,
		retry: false,
		meta: { prefetchedAt: Date.now() },
	});
}

/**
 * Answers a request from its prefetch, running or done, so a hover and the click
 * after it cost one request. A prefetch answers once: a refresh asks the server.
 */
export async function fetchRelativeRequest<T>({
	queryClient,
	queryKey,
	queryFn,
}: RelativeRequest<T>): Promise<T> {
	const prefetch = findPrefetch(queryClient, queryKey);
	if (!prefetch) {
		return queryFn();
	}
	try {
		return await queryClient.fetchQuery<T>({
			queryKey: prefetch.queryKey,
			queryFn,
			staleTime: Infinity,
		});
	} finally {
		queryClient.removeQueries({ queryKey: prefetch.queryKey, exact: true });
	}
}
