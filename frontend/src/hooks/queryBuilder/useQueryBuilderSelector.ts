// eslint-disable-next-line no-restricted-imports
import { useContext } from 'react';
import { isEqual } from 'lodash-es';
import { QueryBuilderContext } from 'providers/QueryBuilder';
import { QueryBuilderContextType } from 'types/common/queryBuilder';
import { useStoreWithEqualityFn } from 'zustand/traditional';

/** Re-renders only when the derived value changes, compared deeply. */
export function useQueryBuilderSelector<T>(
	selector: (state: QueryBuilderContextType) => T,
): T {
	return useStoreWithEqualityFn(
		useContext(QueryBuilderContext),
		selector,
		isEqual,
	);
}
