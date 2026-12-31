import {
	getGetTraceSummaryQueryKey,
	getWaterfallV4,
} from 'api/generated/services/tracedetail';
import type {
	GetWaterfallV4200,
	SpantypesWaterfallSpanDTO,
} from 'api/generated/services/sigNoz.schemas';
import { REACT_QUERY_KEY } from 'constants/reactQueryKeys';
import { traceSummary } from 'tests/fixtures/traceSummary';
import {
	AllTheProviders,
	queryClient,
	renderHook,
	waitFor,
} from 'tests/test-utils';
import { GetTraceV4PayloadProps } from 'types/api/trace/getTraceV3';

import useGetTraceV4 from '../useGetTraceV4';

jest.mock('api/generated/services/tracedetail', () => ({
	__esModule: true,
	getWaterfallV4: jest.fn(),
	getGetTraceSummaryQueryKey: jest.requireActual(
		'api/generated/services/tracedetail',
	).getGetTraceSummaryQueryKey,
}));

const mockGetWaterfallV4 = jest.mocked(getWaterfallV4);

const rootSpan: SpantypesWaterfallSpanDTO = {
	span_id: 'root',
	parent_span_id: '',
	trace_id: 't1',
	level: 0,
	has_children: false,
	name: 'root',
	time_unix: 0,
	duration_nano: 1,
	references: [],
	attributes: {},
	resource: {},
	events: [],
	flags: 0,
	has_error: false,
	is_remote: '',
	kind_string: '',
	response_status_code: '',
	status_code_string: '',
	status_message: '',
	sub_tree_node_count: 0,
};

const waterfallResponse = (totalSpansCount: number): GetWaterfallV4200 => ({
	status: 'success',
	data: {
		spans: [rootSpan],
		totalSpansCount,
		startTimestampMillis: 0,
		endTimestampMillis: 0,
	},
});

const payload = (traceId: string): GetTraceV4PayloadProps => ({
	traceId,
	selectedSpanId: '',
	uncollapsedSpans: [],
	isSelectedSpanIDUnCollapsed: false,
});

const summaryWithMissingSpans = traceSummary({ hasMissingSpans: true });

const MINUTE_MS = 60 * 1000;

const CACHED = { isCacheEnabled: true };

/** Seeds a trace that ended seven minutes ago, so it settled two minutes ago. Returns when it settled. */
const seedSettledSummary = (): number => {
	const endTimestampMillis = Date.now() - 7 * MINUTE_MS;
	queryClient.setQueryData(
		getGetTraceSummaryQueryKey({ traceID: 't1' }),
		traceSummary({ endTimestampMillis }),
	);
	return endTimestampMillis + 5 * MINUTE_MS;
};

const backdateWaterfall = (fetchedAt: number): void => {
	const key = [REACT_QUERY_KEY.GET_TRACE_V4_WATERFALL, 't1', '', false];
	queryClient.setQueryData(key, queryClient.getQueryData(key), {
		updatedAt: fetchedAt,
	});
};

const requestSignal = (call: number): AbortSignal | undefined =>
	mockGetWaterfallV4.mock.calls[call][2];

describe('useGetTraceV4', () => {
	beforeEach(() => {
		mockGetWaterfallV4.mockReset();
	});

	it('cancels the request for the previous trace when the trace changes', async () => {
		mockGetWaterfallV4.mockReturnValue(new Promise(() => {}));
		const { rerender } = renderHook(
			({ traceId }) => useGetTraceV4(payload(traceId), CACHED),
			{ wrapper: AllTheProviders, initialProps: { traceId: 't1' } },
		);
		await waitFor(() => expect(mockGetWaterfallV4).toHaveBeenCalledTimes(1));
		expect(requestSignal(0)?.aborted).toBe(false);

		rerender({ traceId: 't2' });

		await waitFor(() => expect(mockGetWaterfallV4).toHaveBeenCalledTimes(2));
		expect(requestSignal(0)?.aborted).toBe(true);
		expect(requestSignal(1)?.aborted).toBe(false);
	});

	it('serves a reopened trace from the cache', async () => {
		mockGetWaterfallV4.mockResolvedValue(waterfallResponse(1));
		const wrapper = AllTheProviders;
		const first = renderHook(() => useGetTraceV4(payload('t1'), CACHED), {
			wrapper,
		});
		await waitFor(() => expect(first.result.current.isSuccess).toBe(true));
		first.unmount();

		const second = renderHook(() => useGetTraceV4(payload('t1'), CACHED), {
			wrapper,
		});

		expect(second.result.current.isSuccess).toBe(true);
		expect(mockGetWaterfallV4).toHaveBeenCalledTimes(1);
	});

	it('refetches a reopened windowed trace', async () => {
		mockGetWaterfallV4.mockResolvedValue(waterfallResponse(20_000));
		const wrapper = AllTheProviders;
		const first = renderHook(() => useGetTraceV4(payload('t1'), CACHED), {
			wrapper,
		});
		await waitFor(() => expect(first.result.current.isSuccess).toBe(true));
		first.unmount();

		renderHook(() => useGetTraceV4(payload('t1'), CACHED), { wrapper });

		await waitFor(() => expect(mockGetWaterfallV4).toHaveBeenCalledTimes(2));
	});

	it('refetches a reopened trace whose summary reports missing spans', async () => {
		mockGetWaterfallV4.mockResolvedValue(waterfallResponse(1));
		queryClient.setQueryData(
			getGetTraceSummaryQueryKey({ traceID: 't1' }),
			summaryWithMissingSpans,
		);
		const wrapper = AllTheProviders;
		const first = renderHook(() => useGetTraceV4(payload('t1'), CACHED), {
			wrapper,
		});
		await waitFor(() => expect(first.result.current.isSuccess).toBe(true));
		first.unmount();

		renderHook(() => useGetTraceV4(payload('t1'), CACHED), { wrapper });

		await waitFor(() => expect(mockGetWaterfallV4).toHaveBeenCalledTimes(2));
	});

	it('refetches a trace with missing spans when switching back to it', async () => {
		mockGetWaterfallV4.mockResolvedValue(waterfallResponse(1));
		queryClient.setQueryData(
			getGetTraceSummaryQueryKey({ traceID: 't1' }),
			summaryWithMissingSpans,
		);
		const { result, rerender } = renderHook(
			({ traceId }) => useGetTraceV4(payload(traceId), CACHED),
			{ wrapper: AllTheProviders, initialProps: { traceId: 't1' } },
		);
		await waitFor(() => expect(result.current.isSuccess).toBe(true));
		rerender({ traceId: 't2' });
		await waitFor(() => expect(mockGetWaterfallV4).toHaveBeenCalledTimes(2));

		rerender({ traceId: 't1' });

		await waitFor(() => expect(mockGetWaterfallV4).toHaveBeenCalledTimes(3));
		expect(mockGetWaterfallV4.mock.calls[2][0]).toStrictEqual({ traceID: 't1' });
	});

	it('refetches a waterfall fetched before its trace settled', async () => {
		mockGetWaterfallV4.mockResolvedValue(waterfallResponse(1));
		const wrapper = AllTheProviders;
		const first = renderHook(() => useGetTraceV4(payload('t1'), CACHED), {
			wrapper,
		});
		await waitFor(() => expect(first.result.current.isSuccess).toBe(true));
		first.unmount();
		seedSettledSummary();
		backdateWaterfall(Date.now() - 3 * MINUTE_MS);

		renderHook(() => useGetTraceV4(payload('t1'), CACHED), { wrapper });

		await waitFor(() => expect(mockGetWaterfallV4).toHaveBeenCalledTimes(2));
	});

	it('serves a waterfall fetched after its trace settled from the cache', async () => {
		mockGetWaterfallV4.mockResolvedValue(waterfallResponse(1));
		const wrapper = AllTheProviders;
		const first = renderHook(() => useGetTraceV4(payload('t1'), CACHED), {
			wrapper,
		});
		await waitFor(() => expect(first.result.current.isSuccess).toBe(true));
		const cached = first.result.current.data;
		first.unmount();
		seedSettledSummary();
		backdateWaterfall(Date.now() - MINUTE_MS);

		const second = renderHook(() => useGetTraceV4(payload('t1'), CACHED), {
			wrapper,
		});

		expect(second.result.current.data).toStrictEqual(cached);
		expect(mockGetWaterfallV4).toHaveBeenCalledTimes(1);
	});

	it('serves a waterfall fetched exactly when its trace settled from the cache', async () => {
		mockGetWaterfallV4.mockResolvedValue(waterfallResponse(1));
		const wrapper = AllTheProviders;
		const first = renderHook(() => useGetTraceV4(payload('t1'), CACHED), {
			wrapper,
		});
		await waitFor(() => expect(first.result.current.isSuccess).toBe(true));
		first.unmount();
		backdateWaterfall(seedSettledSummary());

		renderHook(() => useGetTraceV4(payload('t1'), CACHED), { wrapper });

		expect(queryClient.isFetching()).toBe(0);
		expect(mockGetWaterfallV4).toHaveBeenCalledTimes(1);
	});
	it('refetches a settled trace on reopen without the cache', async () => {
		mockGetWaterfallV4.mockResolvedValue(waterfallResponse(1));
		const wrapper = AllTheProviders;
		const first = renderHook(() => useGetTraceV4(payload('t1')), { wrapper });
		await waitFor(() => expect(first.result.current.isSuccess).toBe(true));
		first.unmount();
		seedSettledSummary();
		backdateWaterfall(Date.now() - MINUTE_MS);

		renderHook(() => useGetTraceV4(payload('t1')), { wrapper });

		await waitFor(() => expect(mockGetWaterfallV4).toHaveBeenCalledTimes(2));
	});
});
