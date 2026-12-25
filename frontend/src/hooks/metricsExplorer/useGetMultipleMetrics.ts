import {
	useQueries,
	UseQueryOptions,
	UseQueryResult,
} from '@tanstack/react-query';
import {
	getGetMetricMetadataQueryKey,
	getMetricMetadata,
} from 'api/generated/services/metrics';
import { GetMetricMetadata200 } from 'api/generated/services/sigNoz.schemas';

type QueryResult = UseQueryResult<GetMetricMetadata200, Error>;

type UseGetMultipleMetrics = (
	metricNames: string[],
	options?: Omit<UseQueryOptions<GetMetricMetadata200, Error>, 'queryKey'>,
	headers?: Record<string, string>,
) => QueryResult[];

export const useGetMultipleMetrics: UseGetMultipleMetrics = (
	metricNames,
	options,
) =>
	useQueries({
		queries: metricNames.map(
			(metricName) =>
				({
					queryKey: getGetMetricMetadataQueryKey({
						metricName,
					}),

					queryFn: ({ signal }) =>
						getMetricMetadata(
							{
								metricName,
							},
							signal,
						),

					...options,
				}) as UseQueryOptions<GetMetricMetadata200, Error>,
		),
	});
