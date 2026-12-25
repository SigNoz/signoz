import { useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
	useHoverIntent,
	type UseHoverIntentReturn,
} from 'hooks/useHoverIntent';
import { fetchIsGranted } from 'lib/authz/hooks/useAuthZ/fetchIsGranted';

import { preloadRoute } from './preloadRoute';
import {
	ROUTE_DATA_PERMISSIONS,
	ROUTE_DATA_PREFETCH,
} from './routeDataPrefetch';

/**
 * Pointer handlers for a link that load its page's code and first request ahead
 * of the click. The permission check is cheap, so it starts before the pointer
 * rests and the request does not wait for it.
 */
export function usePrefetchRoute(path: string): UseHoverIntentReturn {
	const queryClient = useQueryClient();

	const { onHoverStart: onIntentStart, onHoverEnd } = useHoverIntent(() => {
		void preloadRoute(path);
		// A failed prefetch is dropped: the page asks again and shows the error.
		ROUTE_DATA_PREFETCH[path]?.()
			.then((prefetchRouteData) => prefetchRouteData(queryClient))
			.catch(() => undefined);
	});

	const onHoverStart = useCallback((): void => {
		const permissions = ROUTE_DATA_PERMISSIONS[path];
		if (permissions) {
			fetchIsGranted(queryClient, permissions).catch(() => undefined);
		}
		onIntentStart();
	}, [path, queryClient, onIntentStart]);

	return { onHoverStart, onHoverEnd };
}
