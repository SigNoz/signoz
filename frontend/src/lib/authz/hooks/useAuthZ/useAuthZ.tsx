import { useCallback, useMemo } from 'react';
import { useSharedQueries } from 'hooks/useSharedQueries';

import { getAuthZQueryOptions } from './authZQuery';
import type {
	AuthZCheckResponse,
	BrandedPermission,
	UseAuthZOptions,
	UseAuthZResult,
} from './types';

export function useAuthZ(
	permissions: BrandedPermission[],
	options?: UseAuthZOptions,
): UseAuthZResult {
	const { enabled } = options ?? { enabled: true };

	const queryResults = useSharedQueries(
		permissions.map((permission) => ({
			...getAuthZQueryOptions(permission),
			enabled,
		})),
	);

	const isLoading = useMemo(
		() => queryResults.some((q) => q.isLoading),
		[queryResults],
	);

	const isFetching = useMemo(
		() => queryResults.some((q) => q.isFetching),
		[queryResults],
	);

	const error = useMemo(
		() =>
			!isLoading
				? (queryResults.find((q) => !!q.error)?.error as Error) || null
				: null,
		[isLoading, queryResults],
	);
	const data = useMemo(() => {
		if (isLoading || error) {
			return null;
		}

		return queryResults.reduce((acc, q) => {
			if (!q.data) {
				return acc;
			}

			for (const [key, value] of Object.entries(q.data)) {
				acc[key as BrandedPermission] = value;
			}

			return acc;
		}, {} as AuthZCheckResponse);
	}, [isLoading, error, queryResults]);

	const refetchPermissions = useCallback(() => {
		for (const query of queryResults) {
			void query.refetch();
		}
	}, [queryResults]);

	const allowed = useMemo(() => {
		if (isLoading || error || !data) {
			return false;
		}
		return permissions.every((check) => data[check]?.isGranted === true);
	}, [permissions, data, isLoading, error]);

	const isGranted = useCallback(
		(permission: BrandedPermission): boolean =>
			data?.[permission]?.isGranted === true,
		[data],
	);

	const deniedPermissions = useMemo(() => {
		if (!data) {
			return [];
		}
		return permissions.filter((check) => data[check]?.isGranted !== true);
	}, [permissions, data]);

	return {
		isLoading,
		isFetching,
		error,
		permissions: data ?? null,
		allowed,
		deniedPermissions,
		isGranted,
		refetchPermissions,
	};
}
