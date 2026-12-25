import { RefObject, useLayoutEffect, useRef, useState } from 'react';

/** Height of the content above the rows. A list scrolled past it keeps its place when it changes. */
export function useHeaderHeight(
	headerRef: RefObject<HTMLElement | null>,
	scrollerRef: RefObject<HTMLElement | null>,
): number {
	const [height, setHeight] = useState(0);
	const heightRef = useRef(0);

	// On every commit: the header is the caller's content, and it can change with any of them.
	// oxlint-disable-next-line react-hooks/exhaustive-deps
	useLayoutEffect(() => {
		const next = headerRef.current?.offsetHeight ?? 0;
		const delta = next - heightRef.current;
		if (delta === 0) {
			return;
		}
		const scroller = scrollerRef.current;
		if (scroller && scroller.scrollTop > heightRef.current) {
			scroller.scrollTop += delta;
		}
		heightRef.current = next;
		setHeight(next);
	});

	return height;
}
