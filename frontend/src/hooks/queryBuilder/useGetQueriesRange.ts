import { useMemo } from 'react';
import {
	QueryKey,
	UseQueryOptions,
	UseQueryResult,
} from '@tanstack/react-query';
import { REACT_QUERY_KEY } from 'constants/reactQueryKeys';
import { useQueriesWithPreviousData } from 'hooks/useQueriesWithPreviousData';
import {
	GetMetricQueryRange,
	GetQueryResultsProps,
} from 'lib/dashboard/getQueryResults';
import { SuccessResponse } from 'types/api';
import { MetricRangePayloadProps } from 'types/api/metrics/getQueryRange';

export const useGetQueriesRange = (
	requestData: GetQueryResultsProps[],
	options: UseQueryOptions<SuccessResponse<MetricRangePayloadProps>, Error>,
): UseQueryResult<SuccessResponse<MetricRangePayloadProps>, Error>[] => {
	const queryKey = useMemo(() => {
		if (options?.queryKey) {
			return [...options.queryKey];
		}
		return [REACT_QUERY_KEY.GET_QUERY_RANGE, requestData];
	}, [options?.queryKey, requestData]);

	const queryData = requestData.map((request, index) => ({
		queryFn: async (): Promise<SuccessResponse<MetricRangePayloadProps>> =>
			GetMetricQueryRange(request),
		...options,
		queryKey: [...queryKey, index] as QueryKey,
	}));

	return useQueriesWithPreviousData({ queries: queryData });
};
