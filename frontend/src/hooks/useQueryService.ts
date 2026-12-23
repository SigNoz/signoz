import {
	QueryKey,
	useQuery,
	useQueryClient,
	UseQueryOptions,
	UseQueryResult,
} from 'react-query';
import getService from 'api/metrics/getService';
import { AxiosError } from 'axios';
import {
	CustomTimeType,
	Time,
} from 'container/TopNav/DateTimeSelectionV2/types';
import { useLastVisitData } from 'hooks/useLastVisitData';
import { fetchRelativeRequest } from 'lib/relativePrefetch/relativePrefetch';
import { PayloadProps } from 'types/api/metrics/getService';
import { Tags } from 'hooks/useResourceAttribute/types';

export const useQueryService = ({
	minTime,
	maxTime,
	selectedTime,
	selectedTags,
	options,
}: UseQueryServiceProps): UseQueryResult<PayloadProps, AxiosError> => {
	const queryClient = useQueryClient();
	const queryKey = [minTime, maxTime, selectedTime, selectedTags];
	const lastVisitData = useLastVisitData<PayloadProps>(queryKey);

	return useQuery<PayloadProps, AxiosError>({
		queryFn: () =>
			fetchRelativeRequest({
				queryClient,
				queryKey,
				queryFn: () => getService({ end: maxTime, selectedTags, start: minTime }),
			}),
		queryKey,
		placeholderData: lastVisitData,
		...options,
	});
};

interface UseQueryServiceProps {
	minTime: number;
	maxTime: number;
	selectedTime: Time | CustomTimeType;
	selectedTags: Tags[];
	options?: UseQueryOptions<PayloadProps, AxiosError, PayloadProps, QueryKey>;
}
