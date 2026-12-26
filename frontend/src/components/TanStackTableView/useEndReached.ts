import { useEffect, useRef } from 'react';

interface UseEndReachedOptions {
	items: unknown[];
	lastRenderedIndex: number | undefined;
	onEndReached?: (index: number) => void;
}

/** Calls `onEndReached` once per `items`, when its last one is rendered. */
export function useEndReached({
	items,
	lastRenderedIndex,
	onEndReached,
}: UseEndReachedOptions): void {
	const reportedItemsRef = useRef<unknown[]>(undefined);

	useEffect(() => {
		if (
			!onEndReached ||
			lastRenderedIndex === undefined ||
			lastRenderedIndex !== items.length - 1 ||
			reportedItemsRef.current === items
		) {
			return;
		}
		reportedItemsRef.current = items;
		onEndReached(lastRenderedIndex);
	}, [items, lastRenderedIndex, onEndReached]);
}
