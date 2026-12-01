import {
	MutableRefObject,
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
} from 'react';
import { QueryKey } from 'react-query';
// eslint-disable-next-line no-restricted-imports
import { useSelector } from 'react-redux';
import { ENTITY_VERSION_V5 } from 'constants/app';
import { initialFilters, PANEL_TYPES } from 'constants/queryBuilder';
import { DEFAULT_PER_PAGE_VALUE } from 'container/Controls/config';
import {
	getListQuery,
	getQueryByPanelType,
} from 'container/LogsExplorerViews/explorerUtils';
import { useGetExplorerQueryRange } from 'hooks/queryBuilder/useGetExplorerQueryRange';
import { useQueryBuilder } from 'hooks/queryBuilder/useQueryBuilder';
import { AppState } from 'store/reducers';
import { Warning } from 'types/api';
import APIError from 'types/api/error';
import { Query } from 'types/api/queryBuilder/queryBuilderData';
import { GlobalReducer } from 'types/reducer/globalTime';
import { getListOrderBy } from 'utils/explorerUtils';

import { useCopyLogLink } from '@/hooks/logs/useCopyLogLink';
import { AuditLog } from '../AuditLogs.types';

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
	const { stagedQuery } = useQueryBuilder();
	const { activeLogId } = useCopyLogLink();

	const { minTime, maxTime } = useSelector<AppState, GlobalReducer>(
		(state) => state.globalTime,
	);
	const currentTimeRangeRef = useRef({ minTime, maxTime });

	const [page, setPage] = useState<number>(1);
	const [logs, setLogs] = useState<AuditLog[]>([]);
	const [hasMore, setHasMore] = useState<boolean>(true);
	const [requestData, setRequestData] = useState<Query | null>(null);

	const isNextPageRequestedRef = useRef(false);

	const listQuery = useMemo(() => getListQuery(stagedQuery), [stagedQuery]);
	const orderBy = useMemo(() => getListOrderBy(stagedQuery), [stagedQuery]);

	const getRequestData = useCallback(
		(pageNumber: number): Query | null =>
			getQueryByPanelType(stagedQuery, PANEL_TYPES.LIST, {
				page: pageNumber,
				pageSize: PAGE_SIZE,
				filters: listQuery?.filters || initialFilters,
				filter: listQuery?.filter || { expression: '' },
				orderBy,
				activeLogId,
			}),
		[stagedQuery, listQuery, orderBy, activeLogId],
	);

	useEffect(() => {
		if (
			requestData?.id !== stagedQuery?.id ||
			currentTimeRangeRef.current.minTime !== minTime ||
			currentTimeRangeRef.current.maxTime !== maxTime
		) {
			setLogs([]);
			setPage(1);
			setHasMore(true);
			setRequestData(getRequestData(1));
			currentTimeRangeRef.current = { minTime, maxTime };
		}
	}, [stagedQuery, requestData, getRequestData, minTime, maxTime]);

	const { data, isLoading, isFetching, isError, error } =
		useGetExplorerQueryRange(
			requestData,
			PANEL_TYPES.LIST,
			ENTITY_VERSION_V5,
			{
				keepPreviousData: true,
				enabled: !!requestData,
			},
			{},
			undefined,
			listAuditLogsKeyRef,
			undefined,
			'custom',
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

	useEffect(() => {
		const result = data?.payload?.data?.newResult?.data?.result ?? [];
		const list = result[0]?.list;

		if (!list) {
			return;
		}

		const pageLogs = list.map((item) => item.data as unknown as AuditLog);

		setLogs((previous) => [...previous, ...pageLogs]);
		setHasMore(pageLogs.length === PAGE_SIZE);
	}, [data]);

	useEffect(() => {
		if (!isFetching) {
			isNextPageRequestedRef.current = false;
		}
	}, [isFetching]);

	const onEndReached = useCallback((): void => {
		if (!stagedQuery || !hasMore || isNextPageRequestedRef.current) {
			return;
		}

		isNextPageRequestedRef.current = true;

		const nextPage = page + 1;
		setPage(nextPage);
		setRequestData(getRequestData(nextPage));
	}, [stagedQuery, hasMore, page, getRequestData]);

	return {
		logs,
		isLoading,
		isFetching,
		isError,
		error: apiError,
		warning: data?.warning,
		onEndReached,
	};
}
