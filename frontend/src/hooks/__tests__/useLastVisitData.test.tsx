import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook } from 'tests/test-utils';

import { useLastVisitData } from '../useLastVisitData';

const HOUR = 3_600_000;

function renderLastVisit(
	queryClient: QueryClient,
	queryKey: unknown[],
): string | undefined {
	const { result } = renderHook(() => useLastVisitData<string>(queryKey), {
		wrapper: ({ children }: { children: ReactNode }) => (
			<QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
		),
	});
	return result.current();
}

describe('useLastVisitData', () => {
	it('returns the newest answer to the same relative request', () => {
		const queryClient = new QueryClient();
		queryClient.setQueryData(['logs', '1h', 0, HOUR], 'older', { updatedAt: 1 });
		queryClient.setQueryData(['logs', '1h', HOUR, 2 * HOUR], 'newer', {
			updatedAt: 2,
		});

		expect(renderLastVisit(queryClient, ['logs', '1h', 2 * HOUR, 3 * HOUR])).toBe(
			'newer',
		);
	});

	it('returns nothing when only other requests are cached', () => {
		const queryClient = new QueryClient();
		queryClient.setQueryData(['traces', '1h', 0, HOUR], 'traces');

		expect(
			renderLastVisit(queryClient, ['logs', '1h', HOUR, 2 * HOUR]),
		).toBeUndefined();
	});
});
