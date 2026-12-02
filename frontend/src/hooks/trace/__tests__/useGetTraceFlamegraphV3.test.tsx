import {
	getFlamegraph,
	getGetTraceSummaryQueryKey,
} from 'api/generated/services/tracedetail';
import type {
	GetFlamegraph200,
	GetTraceSummary200,
} from 'api/generated/services/sigNoz.schemas';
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
	getGetTraceSummaryQueryKey: jest.requireActual<
		typeof import('api/generated/services/tracedetail')
	>('api/generated/services/tracedetail').getGetTraceSummaryQueryKey,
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

const summaryWithMissingSpans: GetTraceSummary200 = {
	status: 'success',
	data: {
		hasMissingSpans: true,
		rootServiceName: 'frontend',
		rootServiceEntryPoint: 'GET /',
		rootSpanStatusCode: 'Unset',
		startTimestampMillis: 0,
		endTimestampMillis: 0,
		totalSpansCount: 1,
		totalErrorSpansCount: 0,
	},
};

const settledSummary: GetTraceSummary200 = {
	...summaryWithMissingSpans,
	data: { ...summaryWithMissingSpans.data, hasMissingSpans: false },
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
			({ traceId }) => useGetTraceFlamegraphV3({ traceId, enabled: true }),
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
		queryClient.setQueryData(
			getGetTraceSummaryQueryKey({ traceID: 't1' }),
			settledSummary,
		);
		mockGetFlamegraph.mockResolvedValue(flamegraphResponse);
		const wrapper = AllTheProviders;
		const first = renderHook(
			() => useGetTraceFlamegraphV3({ traceId: 't1', enabled: true }),
			{ wrapper },
		);
		await waitFor(() => expect(first.result.current.isSuccess).toBe(true));
		first.unmount();

		const second = renderHook(
			() => useGetTraceFlamegraphV3({ traceId: 't1', enabled: true }),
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
			() => useGetTraceFlamegraphV3({ traceId: 't1', enabled: true }),
			{ wrapper },
		);
		await waitFor(() => expect(first.result.current.isSuccess).toBe(true));
		first.unmount();

		renderHook(() => useGetTraceFlamegraphV3({ traceId: 't1', enabled: true }), {
			wrapper,
		});

		await waitFor(() => expect(mockGetFlamegraph).toHaveBeenCalledTimes(2));
	});
});
