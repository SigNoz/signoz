import { useCallback } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from '@signozhq/ui/toast';
import {
	getGetDashboardV2QueryKey,
	lockDashboardV2,
	unlockDashboardV2,
} from 'api/generated/services/dashboard';
import type { GetDashboardV2200 } from 'api/generated/services/sigNoz.schemas';
import APIError from 'types/api/error';

interface Args {
	dashboardId: string;
	isLocked: boolean;
	/** Called with the new lock state — for analytics and any extra invalidation. */
	onSuccess?: (locked: boolean) => void;
	/** Called on failure with the state that was asked for — for rolling back optimistic state. */
	onError?: (error: APIError, locked: boolean) => void;
}

export interface ToggleDashboardLock {
	toggleLock: () => void;
	isTogglingLock: boolean;
}

/**
 * Toggles a dashboard's lock and patches the detail-page cache, which runs
 * `staleTime: Infinity` + `refetchOnMount: false` and would otherwise show the
 * stale state. Only the flag is patched: a refetch would reload every panel.
 */
export function useToggleDashboardLock({
	dashboardId,
	isLocked,
	onSuccess,
	onError,
}: Args): ToggleDashboardLock {
	const queryClient = useQueryClient();

	const { mutate, isPending: isLoading } = useMutation({
		// The target travels as the variable: these callbacks come from the latest render,
		// where an optimistic caller has flipped `isLocked` or opened another dashboard.
		mutationFn: ({ id, next }: { id: string; next: boolean }) =>
			next ? lockDashboardV2({ id }) : unlockDashboardV2({ id }),
		onSuccess: (_response, { id, next }) => {
			toast.success(next ? 'Dashboard locked' : 'Dashboard unlocked');
			const key = getGetDashboardV2QueryKey({ id });
			const cached = queryClient.getQueryData<GetDashboardV2200>(key);
			if (cached) {
				queryClient.setQueryData<GetDashboardV2200>(key, {
					...cached,
					data: { ...cached.data, locked: next },
				});
			}
			onSuccess?.(next);
		},
		onError: (error: APIError, { next }) => {
			onError?.(error, next);
		},
	});

	const toggleLock = useCallback(
		(): void => mutate({ id: dashboardId, next: !isLocked }),
		[mutate, dashboardId, isLocked],
	);

	return { toggleLock, isTogglingLock: isLoading };
}
