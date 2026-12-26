import { useQueries, UseQueryResult } from '@tanstack/react-query';
import getDisks from 'api/disks/getDisks';
import getRetentionPeriodApi from 'api/settings/getRetention';
import getRetentionPeriodApiV2 from 'api/settings/getRetentionV2';
import { useAppContext } from 'providers/App/App';
import { ErrorResponse, SuccessResponse, SuccessResponseV2 } from 'types/api';
import { PayloadProps as GetDisksPayload } from 'types/api/disks/getDisks';
import { TTTLType } from 'types/api/settings/common';
import { PayloadProps as GetRetentionPeriodAPIPayloadProps } from 'types/api/settings/getRetention';

type TRetentionAPIReturn<T extends TTTLType> = Promise<
	SuccessResponse<GetRetentionPeriodAPIPayloadProps<T>> | ErrorResponse
>;

type TRetentionAPIReturnV2<T extends TTTLType> = Promise<
	SuccessResponseV2<GetRetentionPeriodAPIPayloadProps<T>>
>;

type RetentionQueries = [
	UseQueryResult<Awaited<TRetentionAPIReturn<'metrics'>>>,
	UseQueryResult<Awaited<TRetentionAPIReturn<'traces'>>>,
	UseQueryResult<Awaited<TRetentionAPIReturnV2<'logs'>>>,
	UseQueryResult<SuccessResponse<GetDisksPayload> | ErrorResponse>,
];

export function useRetentionQueries(): RetentionQueries {
	const { user } = useAppContext();

	return useQueries({
		queries: [
			{
				queryFn: (): TRetentionAPIReturn<'metrics'> =>
					getRetentionPeriodApi('metrics'),
				queryKey: ['getRetentionPeriodApiMetrics', user?.accessJwt],
			},
			{
				queryFn: (): TRetentionAPIReturn<'traces'> =>
					getRetentionPeriodApi('traces'),
				queryKey: ['getRetentionPeriodApiTraces', user?.accessJwt],
			},
			{
				queryFn: (): TRetentionAPIReturnV2<'logs'> => getRetentionPeriodApiV2(), // Only works for logs
				queryKey: ['getRetentionPeriodApiLogs', user?.accessJwt],
			},
			{
				queryFn: getDisks,
				queryKey: ['getDisks', user?.accessJwt],
			},
		],
	});
}
