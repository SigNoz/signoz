import { useMemo } from 'react';
import { useQuery, UseQueryResult } from '@tanstack/react-query';
import { queryRangeV5 } from 'api/generated/services/querier';
import type {
	QueryRangeV5200,
	RenderErrorResponseDTO,
} from 'api/generated/services/sigNoz.schemas';
import type { ErrorType } from 'api/generatedAPIInstance';
import { REACT_QUERY_KEY } from 'constants/reactQueryKeys';
import { getScalarResults } from 'pages/DashboardPage/DashboardContainer/queryV5/v5ResponseData';
import { RowData } from 'pages/MessagingQueues/MessagingQueuesUtils';
import { useQueryCallbacks } from 'hooks/useQueryCallbacks';

import { getKafkaTableRequest, getKafkaTableRows } from './kafkaTableQuery';
import { KafkaTableSpec } from './types';

interface UseKafkaTableRowsArgs {
	spec: KafkaTableSpec;
	startMs: number;
	endMs: number;
	enabled: boolean;
	onError: (error: ErrorType<RenderErrorResponseDTO>) => void;
}

export function useKafkaTableRows({
	spec,
	startMs,
	endMs,
	enabled,
	onError,
}: UseKafkaTableRowsArgs): UseQueryResult<
	RowData[],
	ErrorType<RenderErrorResponseDTO>
> {
	const request = useMemo(
		() => getKafkaTableRequest(spec, startMs, endMs),
		[spec, startMs, endMs],
	);

	const query = useQuery<
		QueryRangeV5200,
		ErrorType<RenderErrorResponseDTO>,
		RowData[]
	>({
		queryKey: [REACT_QUERY_KEY.GET_KAFKA_TABLE_ROWS, request],
		queryFn: ({ signal }) => queryRangeV5(request, signal),
		select: (response) => getKafkaTableRows(spec, getScalarResults(response)),
		enabled,
	});

	useQueryCallbacks(query, { onError });

	return query;
}
