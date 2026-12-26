import type { QueryKey } from '@tanstack/react-query';
import type { ParsedTimeRange } from 'store/globalTime/types';
import { NANO_SECOND_MULTIPLIER } from 'store/globalTime/utils';

import type { InfraMonitoringEntity } from '../constants';
import type {
	K8sBaseFilters,
	K8sBaseListResponse,
	K8sListQueryData,
	K8sListRequest,
} from './types';

const LIST_QUERY = 'k8sBaseList';
const PAGE_SIZE_OFFSET_FROM_LIST_QUERY = 2;

function emptyToUndefined<T>(values: T[]): T[] | undefined {
	return values.length > 0 ? values : undefined;
}

export function getK8sTableStorageKey(entity: InfraMonitoringEntity): string {
	return `k8s-${entity}`;
}

/** What identifies the request within the page's time range. */
export function getK8sListQueryKeyParts({
	entity,
	page,
	pageSize,
	expression,
	orderBy,
	groupBy,
	status,
	podStatus,
	nodeReadiness,
	containerStatus,
	extraQueryKeyParts,
}: K8sListRequest): string[] {
	return [
		LIST_QUERY,
		entity,
		String(pageSize),
		String(page),
		expression,
		JSON.stringify(orderBy),
		JSON.stringify(groupBy),
		status,
		podStatus.join(),
		nodeReadiness.join(),
		containerStatus.join(),
		...extraQueryKeyParts,
	];
}

/** Whether two list query keys differ at most in how many rows they ask for. */
export function isSameListOfAnotherSize(a: QueryKey, b: QueryKey): boolean {
	if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) {
		return false;
	}
	const pageSizeIndex = a.indexOf(LIST_QUERY) + PAGE_SIZE_OFFSET_FROM_LIST_QUERY;
	return a.every(
		(part, index) => index === pageSizeIndex || Object.is(part, b[index]),
	);
}

export function toK8sBaseFilters(
	request: K8sListRequest,
	{ minTime, maxTime }: ParsedTimeRange,
): K8sBaseFilters {
	const { page, pageSize, status, groupBy, orderBy } = request;
	return {
		filter: {
			expression: request.expression,
			filterByStatus:
				status === 'active' || status === 'inactive' ? status : undefined,
			filterByPodStatus: emptyToUndefined(request.podStatus),
			filterByNodeReadiness: emptyToUndefined(request.nodeReadiness),
			filterByContainerStatus: emptyToUndefined(request.containerStatus),
		},
		groupBy: emptyToUndefined(groupBy.map((name) => ({ name }))),
		offset: (page - 1) * pageSize,
		limit: pageSize,
		start: Math.floor(minTime / NANO_SECOND_MULTIPLIER),
		end: Math.floor(maxTime / NANO_SECOND_MULTIPLIER),
		orderBy: orderBy
			? { key: { name: orderBy.columnName }, direction: orderBy.order }
			: undefined,
	};
}

export function toK8sListQueryData<T>(
	response: K8sBaseListResponse<T>,
): K8sListQueryData<T> {
	return {
		data: response.records || response.data || [],
		total: response.total,
		error: response.error,
		endTimeBeforeRetention: response.endTimeBeforeRetention,
		rawData: response.rawData ?? response,
		warning: response.warning ?? null,
	};
}
