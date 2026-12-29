import { useGetSavedView } from 'api/generated/services/saved-view';
import { useGetCompositeQueryParam } from 'hooks/queryBuilder/useGetCompositeQueryParam';
import { useGetSavedViewParams } from 'hooks/saveViews/useGetSavedViewParams';
import { buildSavedViewReadPermission } from 'lib/authz/hooks/useAuthZ/permissions/saved-view.permissions';
import { useAuthZ } from 'lib/authz/hooks/useAuthZ/useAuthZ';

import { UseViewToHydrateReturn } from '../types';

// A url with a viewKey and no query of its own takes the view's query.
export function useViewToHydrate(): UseViewToHydrateReturn {
	const { viewKey } = useGetSavedViewParams();
	const compositeQuery = useGetCompositeQueryParam();
	const needsQuery = !!viewKey && !compositeQuery;

	const { isLoading: isCheckingRead, deniedPermissions } = useAuthZ(
		[buildSavedViewReadPermission(viewKey)],
		{ enabled: needsQuery },
	);
	// A disabled check reports every permission as denied.
	const isReadDenied = needsQuery && deniedPermissions.length > 0;
	const canFetch = needsQuery && !isCheckingRead && !isReadDenied;

	const { data, isError } = useGetSavedView(
		{ id: viewKey },
		// Content that remounts would refetch a failed view, bringing the loader
		// back and unmounting it again.
		{ query: { enabled: canFetch, retryOnMount: false } },
	);

	return {
		view: canFetch ? data?.data : undefined,
		// False once the url has the query or the view can't be read, not when
		// data arrives.
		isHydrating: needsQuery && !isReadDenied && !isError,
	};
}
