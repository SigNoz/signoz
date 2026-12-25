import { RefObject, useEffect } from 'react';

import { useLatestRef } from './useLatestRef';

interface UseAtBottomParams {
	scrollerRef: RefObject<HTMLElement | null>;
	sizerRef: RefObject<HTMLElement | null>;
	threshold: number;
	onChange?: (isAtBottom: boolean) => void;
}

export function useAtBottom({
	scrollerRef,
	sizerRef,
	threshold,
	onChange,
}: UseAtBottomParams): void {
	const onChangeRef = useLatestRef(onChange);
	const isEnabled = !!onChange;

	useEffect(() => {
		const scroller = scrollerRef.current;
		const sizer = sizerRef.current;
		if (!isEnabled || !scroller || !sizer) {
			return undefined;
		}

		let last: boolean | undefined;
		const update = (): void => {
			const gap =
				scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop;
			const isAtBottom = gap <= threshold;
			if (isAtBottom !== last) {
				last = isAtBottom;
				onChangeRef.current?.(isAtBottom);
			}
		};

		const observer = new ResizeObserver(update);
		observer.observe(scroller);
		observer.observe(sizer);
		scroller.addEventListener('scroll', update, { passive: true });
		return (): void => {
			observer.disconnect();
			scroller.removeEventListener('scroll', update);
		};
	}, [isEnabled, threshold, scrollerRef, sizerRef, onChangeRef]);
}
