import { MutableRefObject, useCallback, useMemo } from 'react';
import {
	useAppSelectedTime,
	useAppTimeRange,
} from 'store/globalTime/appTimeHooks';
import {
	keepPreviousData,
	UseQueryOptions,
	UseQueryResult,
} from '@tanstack/react-query';
import { initialQueriesMap, PANEL_TYPES } from 'constants/queryBuilder';
import { REACT_QUERY_KEY } from 'constants/reactQueryKeys';
import { GetQueryResultsProps } from 'lib/dashboard/getQueryResults';
import { useLastVisitData } from 'hooks/useLastVisitData';
import { MetricQueryRangeSuccessResponse } from 'types/api/metrics/getQueryRange';
import { Query } from 'types/api/queryBuilder/queryBuilderData';

import { useGetQueryRange } from './useGetQueryRange';
import { useQueryBuilder } from './useQueryBuilder';

export const useGetExplorerQueryRange = (
	requestData: Query | null,
	panelType: PANEL_TYPES | null,
	options?: Partial<UseQueryOptions<MetricQueryRangeSuccessResponse, Error>> & {
		/** Show the last visit's answer while this one loads. */
		showLastVisit?: boolean;
	},
	params?: Record<string, unknown>,
	isDependentOnQB = true,
	keyRef?: MutableRefObject<any>,
	headers?: Record<string, string>,
	selectedTimeInterval?: GetQueryResultsProps['globalSelectedInterval'],
): UseQueryResult<MetricQueryRangeSuccessResponse, Error> => {
	const { showLastVisit, ...queryOptions } = options ?? {};
	const { isEnabledQuery } = useQueryBuilder();
	const { minTime, maxTime } = useAppTimeRange();
	const globalSelectedInterval = useAppSelectedTime();

	const key =
		typeof options?.queryKey === 'string'
			? options?.queryKey
			: REACT_QUERY_KEY.GET_QUERY_RANGE;

	const isEnabled = useMemo(() => {
		if (!options) {
			return isEnabledQuery;
		}
		if (typeof options.enabled === 'boolean') {
			return options.enabled && (!isDependentOnQB || isEnabledQuery);
		}

		return isEnabledQuery;
	}, [options, isEnabledQuery, isDependentOnQB]);

	const queryKey = [key, globalSelectedInterval, requestData, minTime, maxTime];
	const lastVisitData =
		useLastVisitData<MetricQueryRangeSuccessResponse>(queryKey);
	const isKeepingPrevious = queryOptions.placeholderData === keepPreviousData;
	const lastVisitPlaceholder = useCallback(
		(
			previous: MetricQueryRangeSuccessResponse | undefined,
		): MetricQueryRangeSuccessResponse | undefined =>
			(isKeepingPrevious ? previous : undefined) ?? lastVisitData(),
		[isKeepingPrevious, lastVisitData],
	);

	if (keyRef) {
		keyRef.current = queryKey;
	}

	return useGetQueryRange(
		{
			graphType: panelType || PANEL_TYPES.LIST,
			selectedTime: 'GLOBAL_TIME',
			globalSelectedInterval: selectedTimeInterval ?? globalSelectedInterval,

			query: requestData || initialQueriesMap.metrics,
			params,
		},
		{
			...queryOptions,
			...(showLastVisit && { placeholderData: lastVisitPlaceholder }),
			queryKey,
			enabled: isEnabled,
		},
		headers,
	);
};
