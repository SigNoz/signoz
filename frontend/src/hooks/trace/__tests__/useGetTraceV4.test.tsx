import {
	getGetTraceSummaryQueryKey,
	getWaterfallV4,
} from 'api/generated/services/tracedetail';
import type {
	GetTraceSummary200,
	GetWaterfallV4200,
	SpantypesWaterfallSpanDTO,
} from 'api/generated/services/sigNoz.schemas';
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
	getGetTraceSummaryQueryKey: jest.requireActual<
		typeof import('api/generated/services/tracedetail')
	>('api/generated/services/tracedetail').getGetTraceSummaryQueryKey,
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
	mockGetWaterfallV4.mock.calls[call][2];

describe('useGetTraceV4', () => {
	beforeEach(() => {
		mockGetWaterfallV4.mockReset();
	});

	it('cancels the request for the previous trace when the trace changes', async () => {
		mockGetWaterfallV4.mockReturnValue(new Promise(() => {}));
		const { rerender } = renderHook(
			({ traceId }) => useGetTraceV4(payload(traceId)),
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
		queryClient.setQueryData(
			getGetTraceSummaryQueryKey({ traceID: 't1' }),
			settledSummary,
		);
		mockGetWaterfallV4.mockResolvedValue(waterfallResponse(1));
		const wrapper = AllTheProviders;
		const first = renderHook(() => useGetTraceV4(payload('t1')), { wrapper });
		await waitFor(() => expect(first.result.current.isSuccess).toBe(true));
		first.unmount();

		const second = renderHook(() => useGetTraceV4(payload('t1')), { wrapper });

		expect(second.result.current.isSuccess).toBe(true);
		expect(mockGetWaterfallV4).toHaveBeenCalledTimes(1);
	});

	it('refetches a reopened windowed trace', async () => {
		queryClient.setQueryData(
			getGetTraceSummaryQueryKey({ traceID: 't1' }),
			settledSummary,
		);
		mockGetWaterfallV4.mockResolvedValue(waterfallResponse(20_000));
		const wrapper = AllTheProviders;
		const first = renderHook(() => useGetTraceV4(payload('t1')), { wrapper });
		await waitFor(() => expect(first.result.current.isSuccess).toBe(true));
		first.unmount();

		renderHook(() => useGetTraceV4(payload('t1')), { wrapper });

		await waitFor(() => expect(mockGetWaterfallV4).toHaveBeenCalledTimes(2));
	});

	it('refetches a reopened trace whose summary reports missing spans', async () => {
		mockGetWaterfallV4.mockResolvedValue(waterfallResponse(1));
		queryClient.setQueryData(
			getGetTraceSummaryQueryKey({ traceID: 't1' }),
			summaryWithMissingSpans,
		);
		const wrapper = AllTheProviders;
		const first = renderHook(() => useGetTraceV4(payload('t1')), { wrapper });
		await waitFor(() => expect(first.result.current.isSuccess).toBe(true));
		first.unmount();

		renderHook(() => useGetTraceV4(payload('t1')), { wrapper });

		await waitFor(() => expect(mockGetWaterfallV4).toHaveBeenCalledTimes(2));
	});

	it('refetches a trace with missing spans when switching back to it', async () => {
		mockGetWaterfallV4.mockResolvedValue(waterfallResponse(1));
		queryClient.setQueryData(
			getGetTraceSummaryQueryKey({ traceID: 't1' }),
			summaryWithMissingSpans,
		);
		const { result, rerender } = renderHook(
			({ traceId }) => useGetTraceV4(payload(traceId)),
			{ wrapper: AllTheProviders, initialProps: { traceId: 't1' } },
		);
		await waitFor(() => expect(result.current.isSuccess).toBe(true));
		rerender({ traceId: 't2' });
		await waitFor(() => expect(mockGetWaterfallV4).toHaveBeenCalledTimes(2));

		rerender({ traceId: 't1' });

		await waitFor(() => expect(mockGetWaterfallV4).toHaveBeenCalledTimes(3));
		expect(mockGetWaterfallV4.mock.calls[2][0]).toStrictEqual({ traceID: 't1' });
	});
});
