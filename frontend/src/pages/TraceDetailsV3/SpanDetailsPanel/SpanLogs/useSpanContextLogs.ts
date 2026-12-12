import { useCallback, useMemo } from 'react';
import { useQuery } from 'react-query';
import { convertFiltersToExpression } from 'components/QueryBuilderV2/utils';
import { OPERATORS } from 'constants/queryBuilder';
import { REACT_QUERY_KEY } from 'constants/reactQueryKeys';
import { getOperatorValue } from 'container/QueryBuilder/filters/QueryBuilderSearchV2/utils';
import { GetMetricQueryRange } from 'lib/dashboard/getQueryResults';
import { orderBy, uniqBy } from 'lodash-es';
import { ILog } from 'types/api/logs/log';
import { MetricQueryRangeSuccessResponse } from 'types/api/metrics/getQueryRange';
import { DataTypes } from 'types/api/queryBuilder/queryAutocompleteResponse';
import { Filter } from 'types/api/v5/queryRange';
import { v4 as uuid } from 'uuid';

import { getSpanLogsQueryPayload, getTraceOnlyFilters } from './constants';

interface UseSpanContextLogsProps {
	traceId: string;
	spanId: string;
	timeRange: {
		startTime: number;
		endTime: number;
	};
	checkTraceLogs?: boolean;
	enabled?: boolean;
}

interface UseSpanContextLogsReturn {
	logs: ILog[];
	isLoading: boolean;
	isError: boolean;
	isFetching: boolean;
	spanLogIds: Set<string>;
	isLogSpanRelated: (logId: string) => boolean;
	hasTraceIdLogs: boolean;
}

const traceIdKey = {
	id: uuid(),
	dataType: DataTypes.String,
	type: '',
	key: 'trace_id',
};
/**
 * Creates v5 filter expression for querying logs by trace_id and span_id (for span logs)
 */
const createSpanLogsFilters = (traceId: string, spanId: string): Filter => {
	const spanIdKey = {
		id: uuid(),
		dataType: DataTypes.String,
		type: '',
		key: 'span_id',
	};

	const filters = {
		items: [
			{
				id: uuid(),
				op: getOperatorValue(OPERATORS['=']),
				value: traceId,
				key: traceIdKey,
			},
			{
				id: uuid(),
				op: getOperatorValue(OPERATORS['=']),
				value: spanId,
				key: spanIdKey,
			},
		],
		op: 'AND',
	};

	return convertFiltersToExpression(filters);
};

/**
 * Creates v5 filter expression for querying context logs with id constraints
 */
const createContextFilters = (
	traceId: string,
	logId: string,
	operator: 'lt' | 'gt',
): Filter => {
	const idKey = {
		id: uuid(),
		dataType: DataTypes.String,
		type: '',
		key: 'id',
	};

	const filters = {
		items: [
			{
				id: uuid(),
				op: getOperatorValue(OPERATORS['=']),
				value: traceId,
				key: traceIdKey,
			},
			{
				id: uuid(),
				op: getOperatorValue(operator === 'lt' ? OPERATORS['<'] : OPERATORS['>']),
				value: logId,
				key: idKey,
			},
		],
		op: 'AND',
	};

	return convertFiltersToExpression(filters);
};

const FIVE_MINUTES_IN_MS = 5 * 60 * 1000;
const EMPTY_LOGS: ILog[] = [];

function selectLogs(response: MetricQueryRangeSuccessResponse): ILog[] {
	const rows = response.payload?.data?.newResult?.data?.result[0]?.list;
	return (
		rows?.map(({ data, timestamp }) => ({ ...data, timestamp })) ?? EMPTY_LOGS
	);
}

export const useSpanContextLogs = ({
	traceId,
	spanId,
	timeRange,
	checkTraceLogs = true,
	enabled = true,
}: UseSpanContextLogsProps): UseSpanContextLogsReturn => {
	// Phase 1: Fetch span-specific logs (trace_id + span_id)
	const spanFilter = useMemo(
		() => createSpanLogsFilters(traceId, spanId),
		[traceId, spanId],
	);
	const spanQueryPayload = useMemo(
		() =>
			getSpanLogsQueryPayload(timeRange.startTime, timeRange.endTime, spanFilter),
		[timeRange.startTime, timeRange.endTime, spanFilter],
	);

	const {
		data: spanLogs = EMPTY_LOGS,
		isLoading: isSpanLoading,
		isError: isSpanError,
		isFetching: isSpanFetching,
	} = useQuery({
		queryKey: [
			REACT_QUERY_KEY.SPAN_LOGS,
			traceId,
			spanId,
			timeRange.startTime,
			timeRange.endTime,
		],
		queryFn: () => GetMetricQueryRange(spanQueryPayload),
		select: selectLogs,
		enabled: enabled && !!traceId && !!spanId,
		staleTime: FIVE_MINUTES_IN_MS,
	});

	// Track span log IDs
	const spanLogIds = useMemo(
		() => new Set(spanLogs.map((log) => log.id)),
		[spanLogs],
	);

	// SigNoz log IDs encode the nanosecond timestamp. The descending (timestamp, id)
	// query puts the largest ID first, including when timestamps are identical.
	const firstSpanLog = spanLogs[spanLogs.length - 1];
	const lastSpanLog = spanLogs[0];
	// Phase 2: Fetch context logs before first span log
	const beforeFilter = useMemo(() => {
		if (!firstSpanLog) {
			return null;
		}
		return createContextFilters(traceId, firstSpanLog.id, 'lt');
	}, [traceId, firstSpanLog]);

	const beforeQueryPayload = useMemo(() => {
		if (!beforeFilter) {
			return null;
		}
		return getSpanLogsQueryPayload(
			timeRange.startTime,
			timeRange.endTime,
			beforeFilter,
		);
	}, [timeRange.startTime, timeRange.endTime, beforeFilter]);

	const { data: beforeLogs = EMPTY_LOGS, isFetching: isBeforeFetching } =
		useQuery({
			queryKey: [
				REACT_QUERY_KEY.SPAN_BEFORE_LOGS,
				traceId,
				firstSpanLog?.id,
				timeRange.startTime,
				timeRange.endTime,
			],
			queryFn: beforeQueryPayload
				? (): Promise<MetricQueryRangeSuccessResponse> =>
						GetMetricQueryRange(beforeQueryPayload)
				: undefined,
			select: selectLogs,
			enabled: enabled && !!beforeQueryPayload,
			staleTime: FIVE_MINUTES_IN_MS,
		});

	// Phase 3: Fetch context logs after last span log
	const afterFilter = useMemo(() => {
		if (!lastSpanLog) {
			return null;
		}
		return createContextFilters(traceId, lastSpanLog.id, 'gt');
	}, [traceId, lastSpanLog]);

	const afterQueryPayload = useMemo(() => {
		if (!afterFilter) {
			return null;
		}
		return getSpanLogsQueryPayload(
			timeRange.startTime,
			timeRange.endTime,
			afterFilter,
			'asc',
		);
	}, [timeRange.startTime, timeRange.endTime, afterFilter]);

	const { data: afterLogs = EMPTY_LOGS, isFetching: isAfterFetching } = useQuery(
		{
			queryKey: [
				REACT_QUERY_KEY.SPAN_AFTER_LOGS,
				traceId,
				lastSpanLog?.id,
				timeRange.startTime,
				timeRange.endTime,
			],
			queryFn: afterQueryPayload
				? (): Promise<MetricQueryRangeSuccessResponse> =>
						GetMetricQueryRange(afterQueryPayload)
				: undefined,
			select: selectLogs,
			enabled: enabled && !!afterQueryPayload,
			staleTime: FIVE_MINUTES_IN_MS,
		},
	);

	const allLogs = useMemo(
		() =>
			orderBy(
				uniqBy([...spanLogs, ...beforeLogs, ...afterLogs], 'id'),
				'id',
				'desc',
			),
		[spanLogs, beforeLogs, afterLogs],
	);

	// Phase 4: Check for trace_id-only logs when span has no logs
	// This helps differentiate between "no logs for span" vs "no logs for trace"
	const traceOnlyFilter = useMemo(() => {
		if (spanLogs.length > 0) {
			return null;
		}
		const filters = getTraceOnlyFilters(traceId);
		return convertFiltersToExpression(filters);
	}, [traceId, spanLogs.length]);

	const traceOnlyQueryPayload = useMemo(() => {
		if (!traceOnlyFilter) {
			return null;
		}
		return getSpanLogsQueryPayload(
			timeRange.startTime,
			timeRange.endTime,
			traceOnlyFilter,
		);
	}, [timeRange.startTime, timeRange.endTime, traceOnlyFilter]);

	const { data: traceOnlyData } = useQuery({
		queryKey: [
			REACT_QUERY_KEY.TRACE_ONLY_LOGS,
			traceId,
			timeRange.startTime,
			timeRange.endTime,
		],
		queryFn: traceOnlyQueryPayload
			? (): Promise<MetricQueryRangeSuccessResponse> =>
					GetMetricQueryRange(traceOnlyQueryPayload)
			: undefined,
		enabled:
			enabled &&
			checkTraceLogs &&
			!!traceOnlyQueryPayload &&
			spanLogs.length === 0,
		staleTime: FIVE_MINUTES_IN_MS,
	});

	const hasTraceIdLogs = useMemo(() => {
		if (spanLogs.length > 0) {
			return true;
		}
		return !!(
			traceOnlyData?.payload?.data?.newResult?.data?.result?.[0]?.list?.length || 0
		);
	}, [spanLogs.length, traceOnlyData]);

	// Helper function to check if a log belongs to the span
	const isLogSpanRelated = useCallback(
		(logId: string): boolean => spanLogIds.has(logId),
		[spanLogIds],
	);

	return {
		logs: allLogs,
		isLoading: (!enabled || isSpanLoading) && spanLogs.length === 0,
		isError: isSpanError,
		isFetching: isSpanFetching || isBeforeFetching || isAfterFetching,
		spanLogIds,
		isLogSpanRelated,
		hasTraceIdLogs,
	};
};
