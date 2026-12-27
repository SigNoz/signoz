import { useLayoutEffect, useRef } from 'react';
import { UseQueryResult } from '@tanstack/react-query';

interface QueryCallbacks<TData, TError> {
	onSuccess?: (data: TData) => void;
	onError?: (error: TError) => void;
}

/**
 * Calls back once per finished fetch, also when it returns the same data. A
 * cancelled fetch and a placeholder do not count. Prefer reading the result; this
 * is for work outside React, such as a toast, or state that other code also sets.
 */
export function useQueryCallbacks<TData, TError>(
	{
		data,
		error,
		status,
		isFetching,
		isPlaceholderData,
		dataUpdatedAt,
		errorUpdatedAt,
	}: UseQueryResult<TData, TError>,
	callbacks: QueryCallbacks<TData, TError>,
): void {
	const callbacksRef = useRef(callbacks);
	const handledRef = useRef({ dataUpdatedAt: 0, errorUpdatedAt: 0 });

	// Layout effects, so state set by a callback paints together with the result.
	useLayoutEffect(() => {
		callbacksRef.current = callbacks;
	});

	useLayoutEffect(() => {
		if (isFetching || isPlaceholderData) {
			return;
		}
		const handled = handledRef.current;
		if (status === 'success' && handled.dataUpdatedAt !== dataUpdatedAt) {
			handled.dataUpdatedAt = dataUpdatedAt;
			callbacksRef.current.onSuccess?.(data as TData);
		}
		if (status === 'error' && handled.errorUpdatedAt !== errorUpdatedAt) {
			handled.errorUpdatedAt = errorUpdatedAt;
			callbacksRef.current.onError?.(error as TError);
		}
	}, [
		data,
		error,
		status,
		isFetching,
		isPlaceholderData,
		dataUpdatedAt,
		errorUpdatedAt,
	]);
}
