import { getGetTraceSummaryQueryKey } from 'api/generated/services/tracedetail';
import { rest, server } from 'mocks-server/server';
import {
	AllTheProviders,
	queryClient,
	renderHook,
	waitFor,
} from 'tests/test-utils';
import { traceSummary } from 'tests/fixtures/traceSummary';

import { useTraceSummary } from '../useTraceSummary';

type SummaryOptions = Parameters<typeof traceSummary>[0];

const MINUTE_MS = 60 * 1000;

const CACHED = { isCacheEnabled: true };

type OnRequest = jest.MockedFunction<() => void>;

const serveSummary = (options: SummaryOptions): OnRequest => {
	const onRequest = jest.fn() as OnRequest;
	server.use(
		rest.get('*/api/v1/traces/:traceId/summary', (_req, res, ctx) => {
			onRequest();
			return res(ctx.status(200), ctx.json(traceSummary(options)));
		}),
	);
	return onRequest;
};

const backdateSummary = (fetchedAt: number): void => {
	const key = getGetTraceSummaryQueryKey({ traceID: 't1' });
	queryClient.setQueryData(key, queryClient.getQueryData(key), {
		updatedAt: fetchedAt,
	});
};

const openAndReopen = async (): Promise<void> => {
	const wrapper = AllTheProviders;
	const first = renderHook(() => useTraceSummary('t1', CACHED), { wrapper });
	await waitFor(() => expect(first.result.current.data).toBeDefined());
	first.unmount();
	renderHook(() => useTraceSummary('t1', CACHED), { wrapper });
};

describe('useTraceSummary', () => {
	it('serves a reopened trace from the cache', async () => {
		const onRequest = serveSummary({});

		await openAndReopen();

		expect(queryClient.isFetching()).toBe(0);
		expect(onRequest).toHaveBeenCalledTimes(1);
	});

	it('refetches a reopened trace that has missing spans', async () => {
		const onRequest = serveSummary({ hasMissingSpans: true });

		await openAndReopen();

		await waitFor(() => expect(onRequest).toHaveBeenCalledTimes(2));
	});

	it('refetches a reopened trace that ended in the last few minutes', async () => {
		const onRequest = serveSummary({ endTimestampMillis: Date.now() - 60_000 });

		await openAndReopen();

		await waitFor(() => expect(onRequest).toHaveBeenCalledTimes(2));
	});

	it('refetches a summary fetched before its trace settled', async () => {
		const onRequest = serveSummary({
			endTimestampMillis: Date.now() - 7 * MINUTE_MS,
		});
		const wrapper = AllTheProviders;
		const first = renderHook(() => useTraceSummary('t1', CACHED), { wrapper });
		await waitFor(() => expect(first.result.current.data).toBeDefined());
		first.unmount();
		backdateSummary(Date.now() - 3 * MINUTE_MS);

		renderHook(() => useTraceSummary('t1', CACHED), { wrapper });

		await waitFor(() => expect(onRequest).toHaveBeenCalledTimes(2));
	});

	it('serves a summary fetched after its trace settled from the cache', async () => {
		const onRequest = serveSummary({
			endTimestampMillis: Date.now() - 7 * MINUTE_MS,
		});
		const wrapper = AllTheProviders;
		const first = renderHook(() => useTraceSummary('t1', CACHED), { wrapper });
		await waitFor(() => expect(first.result.current.data).toBeDefined());
		first.unmount();
		backdateSummary(Date.now() - MINUTE_MS);

		renderHook(() => useTraceSummary('t1', CACHED), { wrapper });

		expect(queryClient.isFetching()).toBe(0);
		expect(onRequest).toHaveBeenCalledTimes(1);
	});
	it('refetches a settled trace on reopen without the cache', async () => {
		const onRequest = serveSummary({
			endTimestampMillis: Date.now() - 7 * MINUTE_MS,
		});
		const wrapper = AllTheProviders;
		const first = renderHook(() => useTraceSummary('t1'), { wrapper });
		await waitFor(() => expect(first.result.current.data).toBeDefined());
		first.unmount();
		backdateSummary(Date.now() - MINUTE_MS);

		renderHook(() => useTraceSummary('t1'), { wrapper });

		await waitFor(() => expect(onRequest).toHaveBeenCalledTimes(2));
	});
});
