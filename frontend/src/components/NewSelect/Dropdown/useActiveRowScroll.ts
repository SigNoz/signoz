import { type RefObject, useEffect, useRef } from 'react';

/** Scrolls a row into view when it becomes the active one. */
export function useActiveRowScroll(
	isActive: boolean,
): RefObject<HTMLDivElement | null> {
	const rowRef = useRef<HTMLDivElement>(null);

	useEffect(() => {
		if (isActive) {
			rowRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
		}
	}, [isActive]);

	return rowRef;
}
