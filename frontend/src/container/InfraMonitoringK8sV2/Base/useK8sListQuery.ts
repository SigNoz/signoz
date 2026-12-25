import { useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useGlobalTimeStore } from 'store/globalTime';

import { K8S_LIST_STALE_TIME_MS } from './constants';
import {
	getK8sListQueryKeyParts,
	isSameListOfAnotherSize,
	toK8sBaseFilters,
	toK8sListQueryData,
} from './k8sListRequest';
import type {
	K8sListQueryData,
	UseK8sListQueryArgs,
	UseK8sListQueryReturn,
} from './types';

export function useK8sListQuery<T>({
	request,
	fetchListData,
}: UseK8sListQueryArgs<T>): UseK8sListQueryReturn<T> {
	const queryClient = useQueryClient();
	const selectedTime = useGlobalTimeStore((s) => s.selectedTime);
	const refreshInterval = useGlobalTimeStore((s) => s.refreshInterval);
	const isRefreshEnabled = useGlobalTimeStore((s) => s.isRefreshEnabled);
	const getMinMaxTime = useGlobalTimeStore((s) => s.getMinMaxTime);
	const getAutoRefreshQueryKey = useGlobalTimeStore(
		(s) => s.getAutoRefreshQueryKey,
	);

	const queryKey = useMemo(
		() =>
			getAutoRefreshQueryKey(selectedTime, ...getK8sListQueryKeyParts(request)),
		[getAutoRefreshQueryKey, selectedTime, request],
	);

	const result = useQuery<K8sListQueryData<T>>({
		queryKey,
		queryFn: async ({ signal }) =>
			toK8sListQueryData(
				await fetchListData(toK8sBaseFilters(request, getMinMaxTime()), signal),
			),
		refetchInterval: isRefreshEnabled ? refreshInterval : false,
		staleTime: K8S_LIST_STALE_TIME_MS,
		// The first page of another size already holds the rows this one starts with.
		placeholderData: () => {
			if (request.page !== 1) {
				return undefined;
			}
			const [sameList] = queryClient.getQueryCache().findAll({
				predicate: (query) =>
					query.state.status === 'success' &&
					isSameListOfAnotherSize(queryKey, query.queryKey),
			});
			const shown =
				sameList &&
				queryClient.getQueryData<K8sListQueryData<T>>(sameList.queryKey);
			return shown && { ...shown, data: shown.data.slice(0, request.pageSize) };
		},
	});

	return { ...result, queryKey };
}
