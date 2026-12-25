import { useMemo } from 'react';
import { useQuery, UseQueryResult } from '@tanstack/react-query';
import { queryRangeV5 } from 'api/generated/services/querier';
import type {
	QueryRangeV5200,
	RenderErrorResponseDTO,
} from 'api/generated/services/sigNoz.schemas';
import type { ErrorType } from 'api/generatedAPIInstance';
import { REACT_QUERY_KEY } from 'constants/reactQueryKeys';
import useUrlQuery from 'hooks/useUrlQuery';
import { getScalarResults } from 'pages/DashboardPage/DashboardContainer/queryV5/v5ResponseData';
import { NANO_SECOND_MULTIPLIER } from 'store/globalTime';
import { useAppTimeRange } from 'store/globalTime/appTimeHooks';

import type { RowData } from './CeleryOverviewTable';
import {
	getQueueOverviewFilterExpression,
	getQueueOverviewRequest,
	getQueueOverviewRows,
} from './queueOverviewQuery';

export function useQueueOverview(): UseQueryResult<
	RowData[],
	ErrorType<RenderErrorResponseDTO>
> {
	const { minTime, maxTime } = useAppTimeRange();
	const urlQuery = useUrlQuery();
	const filterExpression = getQueueOverviewFilterExpression(urlQuery);

	const request = useMemo(
		() =>
			getQueueOverviewRequest(
				minTime / NANO_SECOND_MULTIPLIER,
				maxTime / NANO_SECOND_MULTIPLIER,
				filterExpression,
			),
		[minTime, maxTime, filterExpression],
	);

	return useQuery<QueryRangeV5200, ErrorType<RenderErrorResponseDTO>, RowData[]>(
		{
			queryKey: [REACT_QUERY_KEY.GET_QUEUE_OVERVIEW, request],
			queryFn: ({ signal }) => queryRangeV5(request, signal),
			select: (response) => getQueueOverviewRows(getScalarResults(response)[0]),
		},
	);
}
