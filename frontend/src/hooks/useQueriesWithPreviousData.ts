import { useLayoutEffect, useRef } from 'react';
import {
	keepPreviousData,
	useQueries,
	UseQueryOptions,
	UseQueryResult,
} from '@tanstack/react-query';

/**
 * `useQueries` that honours `placeholderData: keepPreviousData`. React Query
 * ignores it there, so this remembers the last data by position in the list.
 */
export function useQueriesWithPreviousData<TData, TError = Error>({
	queries,
}: {
	queries: UseQueryOptions<TData, TError>[];
}): UseQueryResult<TData, TError>[] {
	const previousDataRef = useRef<(TData | undefined)[]>([]);

	const results = useQueries({
		queries: queries.map((query, index) =>
			query.placeholderData === keepPreviousData
				? {
						...query,
						placeholderData: (() =>
							previousDataRef.current[index]) as typeof query.placeholderData,
					}
				: query,
		),
	});

	useLayoutEffect(() => {
		results.forEach(({ data }, index) => {
			if (data !== undefined) {
				previousDataRef.current[index] = data;
			}
		});
	});

	return results as UseQueryResult<TData, TError>[];
}
