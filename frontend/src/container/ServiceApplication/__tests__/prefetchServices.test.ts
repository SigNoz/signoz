import { QueryClient } from '@tanstack/react-query';
import getService from 'api/metrics/getService';
import { FeatureKeys } from 'constants/features';
import { REACT_QUERY_KEY } from 'constants/reactQueryKeys';
import ROUTES from 'constants/routes';
import { attachTestRouter } from 'tests/router-utils';
import { persistTimeDurationForRoute } from 'utils/metricsTimeStorageUtils';

import { prefetchServices } from '../prefetchServices';

jest.mock('api/metrics/getService');
const mockGetService = jest.mocked(getService);
const NANOSECONDS = 1_000_000_000;

function createClient({ usesSpanMetrics = false } = {}): QueryClient {
	const queryClient = new QueryClient();
	queryClient.setQueryData([REACT_QUERY_KEY.GET_FEATURES_FLAGS], {
		httpStatusCode: 200,
		data: [{ name: FeatureKeys.USE_SPAN_METRICS, active: usesSpanMetrics }],
	});
	return queryClient;
}

describe('prefetchServices', () => {
	beforeEach(() => {
		mockGetService.mockReset().mockResolvedValue([]);
	});

	afterEach(() => {
		localStorage.clear();
	});

	it('requests the range the list opens on', async () => {
		const { release } = attachTestRouter(ROUTES.HOME);
		persistTimeDurationForRoute(ROUTES.APPLICATION, '6h');

		await prefetchServices(createClient());
		release();

		expect(mockGetService).toHaveBeenCalledTimes(1);
		const [{ start, end, selectedTags }] = mockGetService.mock.calls[0];
		expect(Math.round((end - start) / NANOSECONDS)).toBe(6 * 3600);
		expect(selectedTags).toStrictEqual([]);
	});

	it('requests nothing when the list reads span metrics', async () => {
		await prefetchServices(createClient({ usesSpanMetrics: true }));

		expect(mockGetService).not.toHaveBeenCalled();
	});

	it('requests nothing before the feature flags are known', async () => {
		await prefetchServices(new QueryClient());

		expect(mockGetService).not.toHaveBeenCalled();
	});
});
