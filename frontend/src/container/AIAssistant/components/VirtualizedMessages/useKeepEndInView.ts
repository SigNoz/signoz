import { RefObject, useCallback, useEffect, useRef } from 'react';
import { VirtuosoHandle } from 'react-virtuoso';

import { AT_BOTTOM_THRESHOLD_PX, QUEUE_CLEARANCE_PX } from './constants';

type Scroller = HTMLElement | Window | null;

/**
 * Keeps the end of the thread clear of the waiting messages when they first appear over it.
 * Returns the ref for the scrolling element.
 */
export function useKeepEndInView(
	virtuosoRef: RefObject<VirtuosoHandle>,
	hasQueue: boolean,
): (scroller: Scroller) => void {
	const scrollerRef = useRef<Scroller>(null);
	const hadQueue = useRef(hasQueue);

	useEffect(() => {
		const hasAppeared = hasQueue && !hadQueue.current;
		hadQueue.current = hasQueue;
		const scroller = scrollerRef.current;
		if (!hasAppeared || !(scroller instanceof HTMLElement)) {
			return;
		}
		// Measured, because Virtuoso can still report the bottom after a scroll up.
		const toEnd =
			scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight;
		if (toEnd <= AT_BOTTOM_THRESHOLD_PX + QUEUE_CLEARANCE_PX) {
			virtuosoRef.current?.scrollToIndex({ index: 'LAST', align: 'end' });
		}
	}, [hasQueue, virtuosoRef]);

	return useCallback((scroller: Scroller): void => {
		scrollerRef.current = scroller;
	}, []);
}
