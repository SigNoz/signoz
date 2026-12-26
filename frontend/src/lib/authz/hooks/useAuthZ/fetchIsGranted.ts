import type { QueryClient } from '@tanstack/react-query';

import { getAuthZQueryOptions } from './authZQuery';
import type { BrandedPermission } from './types';

/** Checks permissions outside a component, from the cache when they are fresh. */
export async function fetchIsGranted(
	queryClient: QueryClient,
	permissions: BrandedPermission[],
): Promise<boolean> {
	const responses = await Promise.all(
		permissions.map((permission) =>
			queryClient.fetchQuery(getAuthZQueryOptions(permission)),
		),
	);
	return permissions.every(
		(permission, index) => responses[index][permission]?.isGranted === true,
	);
}
