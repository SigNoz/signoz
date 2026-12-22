import {
	getFlamegraph,
	getGetTraceSummaryQueryKey,
} from 'api/generated/services/tracedetail';
import type { GetFlamegraph200 } from 'api/generated/services/sigNoz.schemas';
import { REACT_QUERY_KEY } from 'constants/reactQueryKeys';
import { traceSummary } from 'tests/fixtures/traceSummary';
import {
	AllTheProviders,
	queryClient,
	renderHook,
	waitFor,
} from 'tests/test-utils';

import useGetTraceFlamegraphV3 from '../useGetTraceFlamegraphV3';

jest.mock('api/generated/services/tracedetail', () => ({
	__esModule: true,
	getFlamegraph: jest.fn(),
	getGetTraceSummaryQueryKey: jest.requireActual(
		'api/generated/services/tracedetail',
	).getGetTraceSummaryQueryKey,
}));

const mockGetFlamegraph = jest.mocked(getFlamegraph);

const flamegraphResponse: GetFlamegraph200 = {
	status: 'success',
	data: {
		spans: [],
		hasMore: false,
		startTimestampMillis: 0,
		endTimestampMillis: 0,
	},
};

const summaryWithMissingSpans = traceSummary({ hasMissingSpans: true });

const MINUTE_MS = 60 * 1000;

/** Seeds a trace that ended seven minutes ago, so it settled two minutes ago. Returns when it settled. */
const seedSettledSummary = (): number => {
	const endTimestampMillis = Date.now() - 7 * MINUTE_MS;
	queryClient.setQueryData(
		getGetTraceSummaryQueryKey({ traceID: 't1' }),
		traceSummary({ endTimestampMillis }),
	);
	return endTimestampMillis + 5 * MINUTE_MS;
};

const backdateFlamegraph = (fetchedAt: number): void => {
	// The key the hook builds with no selected span and no select fields.
	const key = [
		REACT_QUERY_KEY.GET_TRACE_V3_FLAMEGRAPH,
		't1',
		undefined,
		undefined,
	];
	queryClient.setQueryData(key, queryClient.getQueryData(key), {
		updatedAt: fetchedAt,
	});
};

const requestSignal = (call: number): AbortSignal | undefined =>
	mockGetFlamegraph.mock.calls[call][2];

describe('useGetTraceFlamegraphV3', () => {
	beforeEach(() => {
		mockGetFlamegraph.mockReset();
	});

	it('cancels the request for the previous trace when the trace changes', async () => {
		mockGetFlamegraph.mockReturnValue(new Promise(() => {}));
		const { rerender } = renderHook(
			({ traceId }) =>
				useGetTraceFlamegraphV3({ traceId, enabled: true, isCacheEnabled: true }),
			{ wrapper: AllTheProviders, initialProps: { traceId: 't1' } },
		);
		await waitFor(() => expect(mockGetFlamegraph).toHaveBeenCalledTimes(1));
		expect(requestSignal(0)?.aborted).toBe(false);

		rerender({ traceId: 't2' });

		await waitFor(() => expect(mockGetFlamegraph).toHaveBeenCalledTimes(2));
		expect(requestSignal(0)?.aborted).toBe(true);
		expect(requestSignal(1)?.aborted).toBe(false);
	});

	it('serves a reopened trace from the cache', async () => {
		mockGetFlamegraph.mockResolvedValue(flamegraphResponse);
		const wrapper = AllTheProviders;
		const first = renderHook(
			() =>
				useGetTraceFlamegraphV3({
					traceId: 't1',
					enabled: true,
					isCacheEnabled: true,
				}),
			{ wrapper },
		);
		await waitFor(() => expect(first.result.current.isSuccess).toBe(true));
		first.unmount();

		const second = renderHook(
			() =>
				useGetTraceFlamegraphV3({
					traceId: 't1',
					enabled: true,
					isCacheEnabled: true,
				}),
			{ wrapper },
		);

		expect(second.result.current.data).toStrictEqual(flamegraphResponse.data);
		expect(mockGetFlamegraph).toHaveBeenCalledTimes(1);
	});

	it('refetches a reopened trace whose summary reports missing spans', async () => {
		mockGetFlamegraph.mockResolvedValue(flamegraphResponse);
		queryClient.setQueryData(
			getGetTraceSummaryQueryKey({ traceID: 't1' }),
			summaryWithMissingSpans,
		);
		const wrapper = AllTheProviders;
		const first = renderHook(
			() =>
				useGetTraceFlamegraphV3({
					traceId: 't1',
					enabled: true,
					isCacheEnabled: true,
				}),
			{ wrapper },
		);
		await waitFor(() => expect(first.result.current.isSuccess).toBe(true));
		first.unmount();

		renderHook(
			() =>
				useGetTraceFlamegraphV3({
					traceId: 't1',
					enabled: true,
					isCacheEnabled: true,
				}),
			{
				wrapper,
			},
		);

		await waitFor(() => expect(mockGetFlamegraph).toHaveBeenCalledTimes(2));
	});

	it('refetches a flame graph fetched before its trace settled', async () => {
		mockGetFlamegraph.mockResolvedValue(flamegraphResponse);
		const wrapper = AllTheProviders;
		const first = renderHook(
			() =>
				useGetTraceFlamegraphV3({
					traceId: 't1',
					enabled: true,
					isCacheEnabled: true,
				}),
			{ wrapper },
		);
		await waitFor(() => expect(first.result.current.isSuccess).toBe(true));
		first.unmount();
		seedSettledSummary();
		backdateFlamegraph(Date.now() - 3 * MINUTE_MS);

		renderHook(
			() =>
				useGetTraceFlamegraphV3({
					traceId: 't1',
					enabled: true,
					isCacheEnabled: true,
				}),
			{
				wrapper,
			},
		);

		await waitFor(() => expect(mockGetFlamegraph).toHaveBeenCalledTimes(2));
	});

	it('serves a flame graph fetched after its trace settled from the cache', async () => {
		mockGetFlamegraph.mockResolvedValue(flamegraphResponse);
		const wrapper = AllTheProviders;
		const first = renderHook(
			() =>
				useGetTraceFlamegraphV3({
					traceId: 't1',
					enabled: true,
					isCacheEnabled: true,
				}),
			{ wrapper },
		);
		await waitFor(() => expect(first.result.current.isSuccess).toBe(true));
		first.unmount();
		seedSettledSummary();
		backdateFlamegraph(Date.now() - MINUTE_MS);

		const second = renderHook(
			() =>
				useGetTraceFlamegraphV3({
					traceId: 't1',
					enabled: true,
					isCacheEnabled: true,
				}),
			{ wrapper },
		);

		expect(second.result.current.data).toStrictEqual(flamegraphResponse.data);
		expect(mockGetFlamegraph).toHaveBeenCalledTimes(1);
	});
	it('refetches a settled trace on reopen without the cache', async () => {
		mockGetFlamegraph.mockResolvedValue(flamegraphResponse);
		const wrapper = AllTheProviders;
		const first = renderHook(
			() => useGetTraceFlamegraphV3({ traceId: 't1', enabled: true }),
			{ wrapper },
		);
		await waitFor(() => expect(first.result.current.isSuccess).toBe(true));
		first.unmount();
		seedSettledSummary();
		backdateFlamegraph(Date.now() - MINUTE_MS);

		renderHook(() => useGetTraceFlamegraphV3({ traceId: 't1', enabled: true }), {
			wrapper,
		});

		await waitFor(() => expect(mockGetFlamegraph).toHaveBeenCalledTimes(2));
	});
});
