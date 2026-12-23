import { useMemo, useRef } from 'react';

export interface UseEffectiveDataOptions {
	data: unknown[];
	isLoading: boolean;
	limit?: number;
	skeletonRowCount?: number;
}

/**
 * Keeps the previous rows, or skeletons before the first ones, while `isLoading`. Empty
 * `data` that is not loading empties the table.
 */
export function useEffectiveData<TData>({
	data,
	isLoading,
	limit,
	skeletonRowCount = 10,
}: UseEffectiveDataOptions): TData[] {
	const prevDataRef = useRef<TData[]>(data as TData[]);
	const prevDataSizeRef = useRef(data.length || limit || skeletonRowCount);

	// Update refs when we have real data (not loading)
	if (!isLoading && data.length > 0) {
		prevDataRef.current = data as TData[];
		prevDataSizeRef.current = data.length;
	}

	return useMemo((): TData[] => {
		if (data.length > 0) {
			return data as TData[];
		}
		if (isLoading) {
			if (prevDataRef.current.length > 0) {
				return prevDataRef.current;
			}
			const fakeCount = prevDataSizeRef.current || limit || skeletonRowCount;
			return Array.from({ length: fakeCount }, (_, i) => ({
				id: `skeleton-${i}`,
			})) as TData[];
		}
		return data as TData[];
	}, [isLoading, data, limit, skeletonRowCount]);
}
