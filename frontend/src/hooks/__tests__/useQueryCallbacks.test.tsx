import { ReactNode } from 'react';
import {
	keepPreviousData,
	QueryClient,
	QueryClientProvider,
	useQuery,
	UseQueryResult,
} from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';

import { useQueryCallbacks } from '../useQueryCallbacks';

const onSuccess = jest.fn();
const onError = jest.fn();

function setup(queryFn: jest.Mock): {
	client: QueryClient;
	result: { current: UseQueryResult<string, Error> };
	rerender: (props: { id: string }) => void;
} {
	const client = new QueryClient({
		defaultOptions: { queries: { retry: false } },
	});
	const { result, rerender } = renderHook(
		({ id }: { id: string }) => {
			const query = useQuery<string, Error>({
				queryKey: ['item', id],
				queryFn: () => queryFn(id),
				placeholderData: keepPreviousData,
			});
			useQueryCallbacks(query, { onSuccess, onError });
			return query;
		},
		{
			initialProps: { id: 'a' },
			wrapper: ({ children }: { children: ReactNode }) => (
				<QueryClientProvider client={client}>{children}</QueryClientProvider>
			),
		},
	);
	return { client, result, rerender };
}

describe('useQueryCallbacks', () => {
	beforeEach(() => {
		onSuccess.mockClear();
		onError.mockClear();
	});

	it('reports every finished fetch, even when the data is the same', async () => {
		const { result } = setup(jest.fn().mockResolvedValue('same'));
		await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1));

		await act(async () => {
			await result.current.refetch();
		});

		await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(2));
		expect(onSuccess).toHaveBeenLastCalledWith('same');
	});

	it('skips the previous data shown while a new key loads', async () => {
		const { result, rerender } = setup(jest.fn(async (id) => id));
		await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1));

		rerender({ id: 'b' });
		expect(result.current.data).toBe('a');

		await waitFor(() => expect(result.current.data).toBe('b'));
		expect(onSuccess.mock.calls).toStrictEqual([['a'], ['b']]);
	});

	it('reports each failure', async () => {
		const { result } = setup(jest.fn().mockRejectedValue(new Error('down')));
		await waitFor(() => expect(onError).toHaveBeenCalledTimes(1));

		await act(async () => {
			await result.current.refetch();
		});

		await waitFor(() => expect(onError).toHaveBeenCalledTimes(2));
		expect(onSuccess).not.toHaveBeenCalled();
	});

	it('stays quiet when a refetch is cancelled', async () => {
		const queryFn = jest.fn().mockResolvedValueOnce('first');
		const { client, result } = setup(queryFn);
		await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1));

		queryFn.mockReturnValue(new Promise(() => {}));
		act(() => void result.current.refetch());
		await waitFor(() => expect(result.current.isFetching).toBe(true));
		await act(async () => {
			await client.cancelQueries({ queryKey: ['item', 'a'] });
		});
		await waitFor(() => expect(result.current.isFetching).toBe(false));

		expect(onSuccess).toHaveBeenCalledTimes(1);
		expect(onError).not.toHaveBeenCalled();
	});
});
