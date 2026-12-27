import { useCallback, useMemo } from 'react';
import {
	InfiniteData,
	keepPreviousData,
	QueryKey,
	useInfiniteQuery,
} from '@tanstack/react-query';
// eslint-disable-next-line no-restricted-imports
import { useSelector } from 'react-redux';
import {
	initialFilters,
	initialQueriesMap,
	PANEL_TYPES,
} from 'constants/queryBuilder';
import { REACT_QUERY_KEY } from 'constants/reactQueryKeys';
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

interface UseAuditLogsQueryReturn {
	logs: AuditLog[];
	isLoading: boolean;
	isFetching: boolean;
	/** The rows are the previous query's while a changed query loads. */
	isPreviousData: boolean;
	isError: boolean;
	error: APIError | null;
	warning?: Warning;
	queryKey: QueryKey;
	onEndReached: () => void;
}

export function useAuditLogsQuery(): UseAuditLogsQueryReturn {
	const { stagedQuery, isEnabledQuery } = useQueryBuilder();
	const { activeLogId } = useCopyLogLink();

	const { minTime, maxTime } = useSelector<AppState, GlobalReducer>(
		(state) => state.globalTime,
	);

	const listQuery = useMemo(() => getListQuery(stagedQuery), [stagedQuery]);
	const orderBy = useMemo(() => getListOrderBy(stagedQuery), [stagedQuery]);

	const queryKey = useMemo(
		() => [
			REACT_QUERY_KEY.GET_AUDIT_LOGS,
			stagedQuery,
			minTime,
			maxTime,
			activeLogId,
		],
		[stagedQuery, minTime, maxTime, activeLogId],
	);

	const {
		data,
		isLoading,
		isFetching,
		isError,
		error,
		hasNextPage,
		fetchNextPage,
		isFetchingNextPage,
		isPlaceholderData: isPreviousData,
	} = useInfiniteQuery<
		MetricQueryRangeSuccessResponse,
		APIError,
		InfiniteData<MetricQueryRangeSuccessResponse>,
		QueryKey,
		number
	>({
		queryKey,
		queryFn: ({ pageParam, signal }) =>
			GetMetricQueryRange(
				{
					query:
						getQueryByPanelType(stagedQuery, PANEL_TYPES.LIST, {
							page: pageParam,
							pageSize: PAGE_SIZE,
							filters: listQuery?.filters || initialFilters,
							filter: listQuery?.filter || { expression: '' },
							orderBy,
							activeLogId,
						}) ?? initialQueriesMap.logs,
					graphType: PANEL_TYPES.LIST,
					selectedTime: 'GLOBAL_TIME',
					globalSelectedInterval: 'custom',
				},
				undefined,
				signal,
			),
		initialPageParam: 1,
		getNextPageParam: (lastPage, allPages) =>
			(lastPage.payload.data.newResult.data.result[0]?.list?.length ?? 0) ===
			PAGE_SIZE
				? allPages.length + 1
				: undefined,
		enabled: !!stagedQuery && isEnabledQuery,
		// Keeps the table, and an open column filter in its header, mounted while
		// a changed query loads.
		placeholderData: keepPreviousData,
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

	const onEndReached = useCallback((): void => {
		if (hasNextPage && !isFetchingNextPage) {
			void fetchNextPage({ cancelRefetch: false });
		}
	}, [hasNextPage, isFetchingNextPage, fetchNextPage]);

	return {
		logs,
		isLoading,
		isFetching,
		isPreviousData,
		isError,
		error,
		warning: data?.pages[data.pages.length - 1]?.warning,
		queryKey,
		onEndReached,
	};
}
