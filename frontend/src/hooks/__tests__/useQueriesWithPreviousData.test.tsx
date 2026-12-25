import { ReactNode } from 'react';
import {
	keepPreviousData,
	QueryClient,
	QueryClientProvider,
} from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';

import { useQueriesWithPreviousData } from '../useQueriesWithPreviousData';

it('keeps the last data by position, only for the queries that ask for it', async () => {
	const client = new QueryClient();
	const { result, rerender } = renderHook(
		({ time }: { time: number }) =>
			useQueriesWithPreviousData<string>({
				queries: [
					{
						queryKey: ['kept', time],
						queryFn: async () => `kept ${time}`,
						placeholderData: keepPreviousData,
					},
					{ queryKey: ['plain', time], queryFn: async () => `plain ${time}` },
				],
			}),
		{
			initialProps: { time: 1 },
			wrapper: ({ children }: { children: ReactNode }) => (
				<QueryClientProvider client={client}>{children}</QueryClientProvider>
			),
		},
	);
	await waitFor(() =>
		expect(result.current.map(({ data }) => data)).toStrictEqual([
			'kept 1',
			'plain 1',
		]),
	);

	rerender({ time: 2 });

	expect(result.current.map(({ data }) => data)).toStrictEqual([
		'kept 1',
		undefined,
	]);
	expect(result.current.map(({ isLoading }) => isLoading)).toStrictEqual([
		false,
		true,
	]);
	await waitFor(() =>
		expect(result.current.map(({ data }) => data)).toStrictEqual([
			'kept 2',
			'plain 2',
		]),
	);
});
