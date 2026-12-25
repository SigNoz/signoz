import {
	useCallback,
	// eslint-disable-next-line no-restricted-imports
	useContext,
	useEffect,
	useMemo,
	useReducer,
	useRef,
} from 'react';
import { identity } from 'lodash-es';
import { QueryBuilderContext } from 'providers/QueryBuilder';
import { QueryBuilderContextType } from 'types/common/queryBuilder';
import { useStoreWithEqualityFn } from 'zustand/traditional';

/**
 * Re-renders only when a field this component read has changed. Destructure the
 * fields you need. A handler that only needs the query when it runs reads it
 * from `useGetCurrentQuery` instead, which does not subscribe.
 */
export function useQueryBuilder(): QueryBuilderContextType {
	const store = useContext(QueryBuilderContext);
	const readFields = useRef(new Set<PropertyKey>());

	const areReadFieldsSame = useCallback(
		(previous: QueryBuilderContextType, next: QueryBuilderContextType): boolean =>
			[...readFields.current].every((field) =>
				Object.is(Reflect.get(previous, field), Reflect.get(next, field)),
			),
		[],
	);
	const state = useStoreWithEqualityFn<typeof store, QueryBuilderContextType>(
		store,
		identity,
		areReadFieldsSame,
	);

	const [, renderWithEdit] = useReducer((count: number) => count + 1, 0);
	useEffect(
		() =>
			store.subscribeToEdits(() => {
				if (readFields.current.has('currentQuery')) {
					renderWithEdit();
				}
			}),
		[store],
	);

	return useMemo(
		() =>
			new Proxy(state, {
				get(_target, field): unknown {
					readFields.current.add(field);
					// A field read for the first time was not compared, so `state` may be behind.
					return Reflect.get(store.getState(), field);
				},
			}),
		[state, store],
	);
}
