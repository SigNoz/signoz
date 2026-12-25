import type { VirtualItem } from '@tanstack/react-virtual';
import { useEffect } from 'react';

import { useLatestRef } from './useLatestRef';

interface UseReachedEdgesParams {
	items: VirtualItem[];
	count: number;
	onStartReached?: () => void;
	onEndReached?: (lastIndex: number) => void;
}

export function useReachedEdges({
	items,
	count,
	onStartReached,
	onEndReached,
}: UseReachedEdgesParams): void {
	const callbacksRef = useLatestRef({ onStartReached, onEndReached });

	const first = items[0];
	const startKey = first?.index === 0 ? first.key : undefined;
	const isEndMounted = count > 0 && items[items.length - 1]?.index === count - 1;

	useEffect(() => {
		if (startKey !== undefined) {
			callbacksRef.current.onStartReached?.();
		}
	}, [startKey, callbacksRef]);

	useEffect(() => {
		if (isEndMounted) {
			callbacksRef.current.onEndReached?.(count - 1);
		}
	}, [isEndMounted, count, callbacksRef]);
}
