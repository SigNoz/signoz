import { useGetCompositeQueryParam } from 'hooks/queryBuilder/useGetCompositeQueryParam';
import { useQueryBuilder } from 'hooks/queryBuilder/useQueryBuilder';
import { useGetSavedViewParams } from 'hooks/saveViews/useGetSavedViewParams';

import { useViewToHydrate } from './useViewToHydrate';

// True while the builder has no query to show for a linked view: on its way or
// failed to load.
export function useIsAwaitingViewQuery(): boolean {
	const { stagedQuery } = useQueryBuilder();
	const { viewKey } = useGetSavedViewParams();
	const compositeQuery = useGetCompositeQueryParam();
	const { isHydrating } = useViewToHydrate();

	// The builder stages the url's query a render after the url gets it.
	return !stagedQuery && (isHydrating || (!!viewKey && !!compositeQuery));
}
