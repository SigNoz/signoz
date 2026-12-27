import { ReactNode, useState } from 'react';
import {
	QueryClient,
	QueryClientProvider,
	useQuery,
} from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';

function wrapper({ children }: { children: ReactNode }): JSX.Element {
	const [client] = useState(() => new QueryClient());
	return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe('isLoading', () => {
	it('is false while a query is disabled', () => {
		const { result } = renderHook(
			() => useQuery({ queryKey: ['disabled'], queryFn: () => 1, enabled: false }),
			{ wrapper },
		);

		expect(result.current.isLoading).toBe(false);
		expect(result.current.isSuccess).toBe(false);
	});

	it('is true during the first fetch', async () => {
		const { result } = renderHook(
			() => useQuery({ queryKey: ['enabled'], queryFn: () => 1 }),
			{ wrapper },
		);

		expect(result.current.isLoading).toBe(true);
		await waitFor(() => expect(result.current.data).toBe(1));
		expect(result.current.isLoading).toBe(false);
	});
});
