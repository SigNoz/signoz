import { useQuery, UseQueryResult } from 'react-query';
import { queryRangeV5 } from 'api/generated/services/querier';
import type {
	QueryRangeV5200,
	RenderErrorResponseDTO,
} from 'api/generated/services/sigNoz.schemas';
import type { ErrorType } from 'api/generatedAPIInstance';
import {
	getOnboardingChecks,
	getOnboardingStatusRequest,
	OnboardingCheck,
} from 'components/MessagingQueueHealthCheck/onboardingStatusQuery';
import { REACT_QUERY_KEY } from 'constants/reactQueryKeys';
import { getScalarResults } from 'pages/DashboardPage/DashboardContainer/queryV5/v5ResponseData';
import { MessagingQueueHealthCheckService } from 'pages/MessagingQueues/MessagingQueuesUtils';

const CHECK_WINDOW_MS = 15 * 60 * 1000;

export const useOnboardingStatus = (
	service: MessagingQueueHealthCheckService,
	enabled: boolean,
): UseQueryResult<OnboardingCheck[], ErrorType<RenderErrorResponseDTO>> =>
	useQuery<
		QueryRangeV5200,
		ErrorType<RenderErrorResponseDTO>,
		OnboardingCheck[]
	>({
		queryKey: [REACT_QUERY_KEY.GET_KAFKA_ONBOARDING_STATUS, service],
		queryFn: ({ signal }) => {
			const end = Date.now();
			return queryRangeV5(
				getOnboardingStatusRequest(service, end - CHECK_WINDOW_MS, end),
				signal,
			);
		},
		select: (response) =>
			getOnboardingChecks(service, getScalarResults(response)),
		enabled,
	});
