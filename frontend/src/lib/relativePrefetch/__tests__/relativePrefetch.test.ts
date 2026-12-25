import { QueryClient } from '@tanstack/react-query';

import {
	fetchRelativeRequest,
	prefetchRelativeRequest,
} from '../relativePrefetch';

const HOUR = 3_600_000;
const keyAt = (end: number, range = '1h'): unknown[] => [
	end - HOUR,
	end,
	range,
];

function setup(): {
	queryClient: QueryClient;
	queryFn: jest.MockedFunction<() => Promise<string>>;
} {
	return {
		queryClient: new QueryClient(),
		queryFn: jest.fn<Promise<string>, []>().mockResolvedValue('rows'),
	};
}

describe('relativePrefetch', () => {
	afterEach(() => {
		jest.useRealTimers();
	});

	it('answers the page from the hover request while it is still running', async () => {
		const { queryClient, queryFn } = setup();

		const prefetch = prefetchRelativeRequest({
			queryClient,
			queryKey: keyAt(9 * HOUR),
			queryFn,
		});
		const rows = await fetchRelativeRequest({
			queryClient,
			queryKey: keyAt(9 * HOUR + 500),
			queryFn,
		});
		await prefetch;

		expect(rows).toBe('rows');
		expect(queryFn).toHaveBeenCalledTimes(1);
	});

	it('answers once, so a refresh asks the server', async () => {
		const { queryClient, queryFn } = setup();
		const request = { queryClient, queryKey: keyAt(9 * HOUR), queryFn };
		await prefetchRelativeRequest(request);

		await fetchRelativeRequest(request);
		await fetchRelativeRequest(request);

		expect(queryFn).toHaveBeenCalledTimes(2);
	});

	it('asks the server for another range', async () => {
		const { queryClient, queryFn } = setup();
		await prefetchRelativeRequest({
			queryClient,
			queryKey: keyAt(9 * HOUR),
			queryFn,
		});

		await fetchRelativeRequest({
			queryClient,
			queryKey: keyAt(9 * HOUR, '6h'),
			queryFn,
		});

		expect(queryFn).toHaveBeenCalledTimes(2);
	});

	it('asks the server once the hover is more than 10 seconds old', async () => {
		const { queryClient, queryFn } = setup();
		const request = { queryClient, queryKey: keyAt(9 * HOUR), queryFn };
		jest.useFakeTimers().setSystemTime(9 * HOUR);
		await prefetchRelativeRequest(request);

		jest.setSystemTime(9 * HOUR + 10_001);
		await fetchRelativeRequest(request);

		expect(queryFn).toHaveBeenCalledTimes(2);
	});

	it('asks the server after a hover request that failed', async () => {
		const { queryClient, queryFn } = setup();
		const request = { queryClient, queryKey: keyAt(9 * HOUR), queryFn };
		queryClient.setDefaultOptions({ queries: { retry: false } });
		queryFn.mockRejectedValueOnce(new Error('unavailable'));
		await prefetchRelativeRequest(request);

		await expect(fetchRelativeRequest(request)).resolves.toBe('rows');
	});
});
