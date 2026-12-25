import type { QueryClient } from '@tanstack/react-query';

export interface RelativeRequest<T> {
	queryClient: QueryClient;
	/** Holds the window bounds as numbers and the relative range as a label. */
	queryKey: unknown[];
	queryFn: () => Promise<T>;
}
