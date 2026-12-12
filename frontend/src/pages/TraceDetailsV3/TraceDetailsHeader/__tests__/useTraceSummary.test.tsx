import type { GetTraceSummary200 } from 'api/generated/services/sigNoz.schemas';
import { rest, server } from 'mocks-server/server';
import {
	AllTheProviders,
	queryClient,
	renderHook,
	waitFor,
} from 'tests/test-utils';

import { useTraceSummary } from '../useTraceSummary';

type SummaryOptions = {
	hasMissingSpans?: boolean;
	endTimestampMillis?: number;
};

const summaryResponse = ({
	hasMissingSpans = false,
	endTimestampMillis = 0,
}: SummaryOptions): GetTraceSummary200 => ({
	status: 'success',
	data: {
		hasMissingSpans,
		rootServiceName: 'frontend',
		rootServiceEntryPoint: 'GET /',
		rootSpanStatusCode: 'Unset',
		startTimestampMillis: 0,
		endTimestampMillis,
		totalSpansCount: 1,
		totalErrorSpansCount: 0,
	},
});

type OnRequest = jest.MockedFunction<() => void>;

const serveSummary = (options: SummaryOptions): OnRequest => {
	const onRequest = jest.fn() as OnRequest;
	server.use(
		rest.get('*/api/v1/traces/:traceId/summary', (_req, res, ctx) => {
			onRequest();
			return res(ctx.status(200), ctx.json(summaryResponse(options)));
		}),
	);
	return onRequest;
};

const openAndReopen = async (): Promise<void> => {
	const wrapper = AllTheProviders;
	const first = renderHook(() => useTraceSummary('t1'), { wrapper });
	await waitFor(() => expect(first.result.current.data).toBeDefined());
	first.unmount();
	renderHook(() => useTraceSummary('t1'), { wrapper });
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
});
