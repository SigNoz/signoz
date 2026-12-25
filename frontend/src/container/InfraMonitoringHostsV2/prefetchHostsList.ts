import type { QueryClient } from '@tanstack/react-query';
import { getInitialPageSize } from 'components/TanStackTableView/fittedPageSize';
import ROUTES from 'constants/routes';
import {
	DEFAULT_K8S_PAGE_SIZE,
	K8S_LIST_STALE_TIME_MS,
} from 'container/InfraMonitoringK8sV2/Base/constants';
import {
	getK8sListQueryKeyParts,
	getK8sTableStorageKey,
	toK8sBaseFilters,
	toK8sListQueryData,
} from 'container/InfraMonitoringK8sV2/Base/k8sListRequest';
import type { K8sListRequest } from 'container/InfraMonitoringK8sV2/Base/types';
import { InfraMonitoringEntity } from 'container/InfraMonitoringK8sV2/constants';
import { defaultGlobalTimeStore } from 'store/globalTime/globalTimeStore';
import { parseSelectedTime } from 'store/globalTime/utils';
import { getRelativeTimeForRoute } from 'utils/metricsTimeStorageUtils';

import { fetchHostsList } from './fetchHostsList';

const entity = InfraMonitoringEntity.HOSTS;

/** Loads the first page of hosts the list opens on. */
export async function prefetchHostsList(
	queryClient: QueryClient,
): Promise<void> {
	const selectedTime = getRelativeTimeForRoute(
		ROUTES.INFRASTRUCTURE_MONITORING_HOSTS,
	);
	if (!selectedTime) {
		return;
	}
	const request: K8sListRequest = {
		entity,
		page: 1,
		pageSize: getInitialPageSize(
			getK8sTableStorageKey(entity),
			DEFAULT_K8S_PAGE_SIZE,
		),
		expression: '',
		orderBy: null,
		groupBy: [],
		status: '',
		podStatus: [],
		nodeReadiness: [],
		containerStatus: [],
		extraQueryKeyParts: [],
	};
	await queryClient.prefetchQuery({
		queryKey: defaultGlobalTimeStore
			.getState()
			.getAutoRefreshQueryKey(selectedTime, ...getK8sListQueryKeyParts(request)),
		// Without the signal: the page may switch to its fitted size, which would abort this.
		queryFn: async () => {
			const response = await fetchHostsList(
				toK8sBaseFilters(request, parseSelectedTime(selectedTime)),
			);
			// The page asks again instead of opening on a cached error.
			if (response.error) {
				throw response.error;
			}
			return toK8sListQueryData(response);
		},
		retry: false,
		staleTime: K8S_LIST_STALE_TIME_MS,
	});
}
