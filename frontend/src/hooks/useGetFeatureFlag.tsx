import { useQuery, UseQueryResult } from '@tanstack/react-query';
import list from 'api/v1/features/list';
import { REACT_QUERY_KEY } from 'constants/reactQueryKeys';
import { SuccessResponseV2 } from 'types/api';
import APIError from 'types/api/error';
import { FeatureFlagProps } from 'types/api/features/getFeaturesFlags';
import { useQueryCallbacks } from 'hooks/useQueryCallbacks';

type UseGetFeatureFlag = UseQueryResult<
	SuccessResponseV2<FeatureFlagProps[]>,
	APIError
>;

export const useGetFeatureFlag = (
	onSuccessHandler: (routes: FeatureFlagProps[]) => void,
	isLoggedIn: boolean,
): UseGetFeatureFlag => {
	const query = useQuery<SuccessResponseV2<FeatureFlagProps[]>, APIError>({
		queryKey: [REACT_QUERY_KEY.GET_FEATURES_FLAGS],
		queryFn: () => list(),
		retryOnMount: false,
		enabled: !!isLoggedIn,
	});

	useQueryCallbacks(query, {
		onSuccess: (response) => onSuccessHandler(response.data),
	});

	return query;
};
