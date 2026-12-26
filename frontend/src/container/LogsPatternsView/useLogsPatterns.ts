import { useMemo } from 'react';
import { useQuery } from 'react-query';
// eslint-disable-next-line no-restricted-imports
import { useSelector } from 'react-redux';
import { queryRangeV5 } from 'api/generated/services/querier';
import {
	QueryRangeV5200,
	RenderErrorResponseDTO,
} from 'api/generated/services/sigNoz.schemas';
import { ErrorType } from 'api/generatedAPIInstance';
import { getFilter } from 'api/v5/queryRange/prepareQueryRangePayloadV5';
import { REACT_QUERY_KEY } from 'constants/reactQueryKeys';
import { getListQuery } from 'container/LogsExplorerViews/explorerUtils';
import { useQueryBuilder } from 'hooks/queryBuilder/useQueryBuilder';
import { AppState } from 'store/reducers';
import { Warning } from 'types/api';
import APIError from 'types/api/error';
import { GlobalReducer } from 'types/reducer/globalTime';
import { toAPIError } from 'utils/errorUtils';

import { PatternRow } from './types';
import {
	buildPatternsRequest,
	getPatternsData,
	getPatternsTimeRange,
	toPatternRows,
} from './utils';

interface UseLogsPatterns {
	rows: PatternRow[];
	sampleRate: number;
	isFilterApplied: boolean;
	isLoading: boolean;
	isFetching: boolean;
	error: APIError | null;
	warning: Warning | undefined;
	queryKey: unknown[];
}

export function useLogsPatterns(): UseLogsPatterns {
	const { stagedQuery } = useQueryBuilder();
	const { minTime, maxTime } = useSelector<AppState, GlobalReducer>(
		(state) => state.globalTime,
	);

	const listQuery = useMemo(() => getListQuery(stagedQuery), [stagedQuery]);
	const filterExpression = listQuery ? getFilter(listQuery).expression : '';

	const timeRange = useMemo(
		() => getPatternsTimeRange(minTime, maxTime),
		[minTime, maxTime],
	);

	const request = useMemo(
		() =>
			buildPatternsRequest(
				listQuery?.queryName || 'A',
				filterExpression,
				timeRange,
			),
		[listQuery?.queryName, filterExpression, timeRange],
	);

	// The staged query id changes on every Run Query, so an unchanged filter refetches too.
	const queryKey = useMemo(
		() => [REACT_QUERY_KEY.GET_LOG_PATTERNS, request, stagedQuery?.id],
		[request, stagedQuery?.id],
	);

	const { data, isLoading, isIdle, isFetching, error } = useQuery<
		QueryRangeV5200,
		ErrorType<RenderErrorResponseDTO>
	>({
		queryKey,
		queryFn: ({ signal }) => queryRangeV5(request, signal),
		enabled: !!listQuery,
	});

	const patternsData = useMemo(() => getPatternsData(data), [data]);
	const rows = useMemo(
		() => toPatternRows(patternsData, timeRange),
		[patternsData, timeRange],
	);
	const apiError = useMemo(() => (error ? toAPIError(error) : null), [error]);

	return {
		rows,
		sampleRate: patternsData?.sampleRate ?? 1,
		isFilterApplied: filterExpression.trim() !== '',
		isLoading: isLoading || isIdle,
		isFetching,
		error: apiError,
		warning: data?.data?.warning as Warning | undefined,
		queryKey,
	};
}
