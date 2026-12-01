import { MutableRefObject, useCallback, useMemo, useRef } from 'react';
import { QueryKey, useInfiniteQuery } from 'react-query';
// eslint-disable-next-line no-restricted-imports
import { useSelector } from 'react-redux';
import { ENTITY_VERSION_V5 } from 'constants/app';
import {
	initialFilters,
	initialQueriesMap,
	PANEL_TYPES,
} from 'constants/queryBuilder';
import { DEFAULT_PER_PAGE_VALUE } from 'container/Controls/config';
import {
	getListQuery,
	getQueryByPanelType,
} from 'container/LogsExplorerViews/explorerUtils';
import { useQueryBuilder } from 'hooks/queryBuilder/useQueryBuilder';
import { GetMetricQueryRange } from 'lib/dashboard/getQueryResults';
import { AppState } from 'store/reducers';
import { MetricQueryRangeSuccessResponse } from 'types/api/metrics/getQueryRange';
import { Warning } from 'types/api';
import APIError from 'types/api/error';
import { GlobalReducer } from 'types/reducer/globalTime';
import { getListOrderBy } from 'utils/explorerUtils';

import { useCopyLogLink } from '@/hooks/logs/useCopyLogLink';
import { AuditLog } from '../types';

const PAGE_SIZE = DEFAULT_PER_PAGE_VALUE;

interface UseAuditLogsQueryArgs {
	listAuditLogsKeyRef: MutableRefObject<QueryKey | undefined>;
}

interface UseAuditLogsQueryReturn {
	logs: AuditLog[];
	isLoading: boolean;
	isFetching: boolean;
	isError: boolean;
	error: APIError | null;
	warning?: Warning;
	onEndReached: () => void;
}

export function useAuditLogsQuery({
	listAuditLogsKeyRef,
}: UseAuditLogsQueryArgs): UseAuditLogsQueryReturn {
	const { stagedQuery, isEnabledQuery } = useQueryBuilder();
	const { activeLogId } = useCopyLogLink();

	const { minTime, maxTime } = useSelector<AppState, GlobalReducer>(
		(state) => state.globalTime,
	);

	const listQuery = useMemo(() => getListQuery(stagedQuery), [stagedQuery]);
	const orderBy = useMemo(() => getListOrderBy(stagedQuery), [stagedQuery]);

	const activeLogIdRef = useRef(activeLogId);
	activeLogIdRef.current = activeLogId;

	const queryKey = useMemo(
		() => ['audit-logs', stagedQuery, minTime, maxTime],
		[stagedQuery, minTime, maxTime],
	);
	// eslint-disable-next-line no-param-reassign
	listAuditLogsKeyRef.current = queryKey;

	const {
		data,
		isLoading,
		isFetching,
		isError,
		error,
		hasNextPage,
		fetchNextPage,
		isFetchingNextPage,
	} = useInfiniteQuery<MetricQueryRangeSuccessResponse, APIError | Error>({
		queryKey,
		queryFn: ({ pageParam = 1, signal }) =>
			GetMetricQueryRange(
				{
					query:
						getQueryByPanelType(stagedQuery, PANEL_TYPES.LIST, {
							page: pageParam as number,
							pageSize: PAGE_SIZE,
							filters: listQuery?.filters || initialFilters,
							filter: listQuery?.filter || { expression: '' },
							orderBy,
							activeLogId: activeLogIdRef.current,
						}) ?? initialQueriesMap.logs,
					graphType: PANEL_TYPES.LIST,
					selectedTime: 'GLOBAL_TIME',
					globalSelectedInterval: 'custom',
				},
				ENTITY_VERSION_V5,
				undefined,
				signal,
			),
		getNextPageParam: (lastPage, allPages) =>
			(lastPage.payload.data.newResult.data.result[0]?.list?.length ?? 0) ===
			PAGE_SIZE
				? allPages.length + 1
				: undefined,
		enabled: !!stagedQuery && isEnabledQuery,
	});

	const logs = useMemo(
		() =>
			(data?.pages ?? []).flatMap((page) =>
				(page.payload.data.newResult.data.result[0]?.list ?? []).map(
					(item) => item.data as unknown as AuditLog,
				),
			),
		[data?.pages],
	);

	const apiError = useMemo(() => {
		if (!error) {
			return null;
		}
		return error instanceof APIError
			? error
			: new APIError({
					httpStatusCode: 500,
					error: {
						code: 'UNKNOWN_ERROR',
						message: error.message,
						url: '',
						errors: [],
					},
				});
	}, [error]);

	const onEndReached = useCallback((): void => {
		if (hasNextPage && !isFetchingNextPage) {
			void fetchNextPage({ cancelRefetch: false });
		}
	}, [hasNextPage, isFetchingNextPage, fetchNextPage]);

	return {
		logs,
		isLoading,
		isFetching,
		isError,
		error: apiError,
		warning: data?.pages[data.pages.length - 1]?.warning,
		onEndReached,
	};
}
