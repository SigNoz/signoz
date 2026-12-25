import { type RefObject, useLayoutEffect, useState } from 'react';

import { getPopupPosition, type PopupPosition } from './popupPosition';
import type { SelectPlacement } from './types';

interface UsePopupPositionArgs {
	open: boolean;
	triggerRef: RefObject<HTMLElement | null>;
	popupRef: RefObject<HTMLElement | null>;
	placement: SelectPlacement;
}

/** Keeps the open popup next to its trigger while either one moves or resizes. */
export function usePopupPosition({
	open,
	triggerRef,
	popupRef,
	placement,
}: UsePopupPositionArgs): PopupPosition | undefined {
	const [position, setPosition] = useState<PopupPosition>();

	useLayoutEffect(() => {
		const trigger = triggerRef.current;
		const popup = popupRef.current;
		if (!open || !trigger || !popup) {
			return undefined;
		}

		const place = (): void => {
			const next = getPopupPosition(trigger, popup, placement);
			setPosition((previous) =>
				previous?.top === next.top &&
				previous.left === next.left &&
				previous.width === next.width
					? previous
					: next,
			);
		};

		place();
		const observer = new ResizeObserver(place);
		observer.observe(trigger);
		observer.observe(popup);
		window.addEventListener('scroll', place, true);
		window.addEventListener('resize', place);

		return (): void => {
			observer.disconnect();
			window.removeEventListener('scroll', place, true);
			window.removeEventListener('resize', place);
		};
	}, [open, triggerRef, popupRef, placement]);

	return position;
}
