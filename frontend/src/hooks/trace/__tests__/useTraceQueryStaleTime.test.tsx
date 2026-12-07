import type { GetTraceSummary200 } from 'api/generated/services/sigNoz.schemas';
import { getGetTraceSummaryQueryKey } from 'api/generated/services/tracedetail';
import { AllTheProviders, queryClient, renderHook } from 'tests/test-utils';

import { useTraceQueryStaleTime } from '../useTraceQueryStaleTime';

const MINUTE_MS = 60 * 1000;
const CACHE_MS = 5 * MINUTE_MS;

const seedSummary = ({
	hasMissingSpans = false,
	endTimestampMillis,
	fetchedAt,
}: {
	hasMissingSpans?: boolean;
	endTimestampMillis: number;
	fetchedAt: number;
}): void => {
	const summary: GetTraceSummary200 = {
		status: 'success',
		data: {
			hasMissingSpans,
			rootServiceName: 'frontend',
			rootServiceEntryPoint: 'GET /',
			rootSpanStatusCode: 'Unset',
			startTimestampMillis: endTimestampMillis - 1000,
			endTimestampMillis,
			totalSpansCount: 1,
			totalErrorSpansCount: 0,
		},
	};
	queryClient.setQueryData(
		getGetTraceSummaryQueryKey({ traceID: 't1' }),
		summary,
		{
			updatedAt: fetchedAt,
		},
	);
};

const staleTime = (): number =>
	renderHook(() => useTraceQueryStaleTime('t1'), { wrapper: AllTheProviders })
		.result.current;

describe('useTraceQueryStaleTime', () => {
	it('caches a trace whose summary was fetched well after it ended', () => {
		const now = Date.now();
		seedSummary({ endTimestampMillis: now - 10 * MINUTE_MS, fetchedAt: now });

		expect(staleTime()).toBe(CACHE_MS);
	});

	it('refetches a trace whose summary was fetched soon after it ended', () => {
		const now = Date.now();
		seedSummary({
			endTimestampMillis: now - 6 * MINUTE_MS,
			fetchedAt: now - 5 * MINUTE_MS,
		});

		expect(staleTime()).toBe(0);
	});

	it('refetches a trace whose summary reports missing spans', () => {
		const now = Date.now();
		seedSummary({
			hasMissingSpans: true,
			endTimestampMillis: now - 10 * MINUTE_MS,
			fetchedAt: now,
		});

		expect(staleTime()).toBe(0);
	});

	it('refetches a trace with no cached summary', () => {
		expect(staleTime()).toBe(0);
	});
});
