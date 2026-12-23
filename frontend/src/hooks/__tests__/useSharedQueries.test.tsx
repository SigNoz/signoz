import { type ReactNode, useLayoutEffect } from 'react';
import { QueryClient, QueryClientProvider } from 'react-query';
import { renderHook } from 'tests/test-utils';

import { useSharedQueries } from '../useSharedQueries';

const queryKey = ['authz', 'dashboard:list'];
const waitForever = (): Promise<string> => new Promise(() => undefined);

describe('useSharedQueries', () => {
	it('shows a request that settles between the first render and the subscription', () => {
		const queryClient = new QueryClient();
		void queryClient.prefetchQuery(queryKey, waitForever);

		const { result } = renderHook(
			() => {
				const [query] = useSharedQueries([
					{ queryKey, queryFn: waitForever, staleTime: Infinity },
				]);
				useLayoutEffect(() => {
					queryClient.setQueryData(queryKey, 'granted');
				}, []);
				return query;
			},
			{
				wrapper: ({ children }: { children: ReactNode }) => (
					<QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
				),
			},
		);

		expect(result.current.data).toBe('granted');
	});
});
