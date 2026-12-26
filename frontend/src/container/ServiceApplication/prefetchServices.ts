import type { QueryClient } from '@tanstack/react-query';
import getService from 'api/metrics/getService';
import { FeatureKeys } from 'constants/features';
import { REACT_QUERY_KEY } from 'constants/reactQueryKeys';
import ROUTES from 'constants/routes';
import {
	convertRawQueriesToTraceSelectedTags,
	getResourceAttributeQueriesFromURL,
} from 'hooks/useResourceAttribute/utils';
import GetMinMax from 'lib/getMinMax';
import { prefetchRelativeRequest } from 'lib/relativePrefetch/relativePrefetch';
import type { SuccessResponseV2 } from 'types/api';
import type { FeatureFlagProps } from 'types/api/features/getFeaturesFlags';
import { getRelativeTimeForRoute } from 'utils/metricsTimeStorageUtils';

/** Loads the services the list opens on. The span metrics list asks otherwise. */
export async function prefetchServices(
	queryClient: QueryClient,
): Promise<void> {
	const flags = queryClient.getQueryData<SuccessResponseV2<FeatureFlagProps[]>>([
		REACT_QUERY_KEY.GET_FEATURES_FLAGS,
	]);
	const selectedTime = getRelativeTimeForRoute(ROUTES.APPLICATION);
	const usesSpanMetrics = flags?.data.some(
		({ name, active }) => name === FeatureKeys.USE_SPAN_METRICS && active,
	);
	if (!flags || usesSpanMetrics || !selectedTime) {
		return;
	}

	const { minTime, maxTime } = GetMinMax(selectedTime);
	const selectedTags = convertRawQueriesToTraceSelectedTags(
		getResourceAttributeQueriesFromURL(),
	);
	await prefetchRelativeRequest({
		queryClient,
		queryKey: [minTime, maxTime, selectedTime, selectedTags],
		queryFn: () => getService({ start: minTime, end: maxTime, selectedTags }),
	});
}
