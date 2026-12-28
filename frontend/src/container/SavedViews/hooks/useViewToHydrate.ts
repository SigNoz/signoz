import { useGetSavedView } from 'api/generated/services/saved-view';
import { useGetCompositeQueryParam } from 'hooks/queryBuilder/useGetCompositeQueryParam';
import { useGetSavedViewParams } from 'hooks/saveViews/useGetSavedViewParams';

import { UseViewToHydrateReturn } from '../types';

// A url with a viewKey and no query of its own takes the view's query.
export function useViewToHydrate(): UseViewToHydrateReturn {
	const { viewKey } = useGetSavedViewParams();
	const compositeQuery = useGetCompositeQueryParam();
	const needsQuery = !!viewKey && !compositeQuery;

	const { data, isError } = useGetSavedView(
		{ id: viewKey },
		{ query: { enabled: needsQuery } },
	);

	return {
		view: needsQuery ? data?.data : undefined,
		// False once the url has the query or the fetch fails, not when data arrives.
		isHydrating: needsQuery && !isError,
	};
}
