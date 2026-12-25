// eslint-disable-next-line no-restricted-imports
import { useCallback, useContext } from 'react';
import { QueryBuilderContext } from 'providers/QueryBuilder';
import { Query } from 'types/api/queryBuilder/queryBuilderData';

/**
 * A stable function that returns the query being edited, for handlers. Reading
 * `currentQuery` from `useQueryBuilder` re-renders the component per keystroke.
 */
export function useGetCurrentQuery(): () => Query {
	const store = useContext(QueryBuilderContext);
	return useCallback(() => store.getState().currentQuery, [store]);
}
