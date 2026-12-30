import {
	PointerEvent as ReactPointerEvent,
	useCallback,
	useEffect,
	useRef,
} from 'react';
import { doesPressKeepPanelsOpen } from 'lib/keepPanelsOpen/utils';

/**
 * Calls `onClose` on any press outside the elements given the returned handler as
 * `onPointerDownCapture`. Menus and dialogs rendered in portals still count as
 * inside: React events follow the component tree.
 *
 * The document listener runs in the capture phase, so an outside element that
 * stops propagation still closes. It runs before React marks the press, so the
 * check waits for the dispatch to finish. On a busy page the next press can come
 * before that check, so each inside press is kept on its own.
 */
export function useCloseOnOutsidePress(
	enabled: boolean,
	onClose: () => void,
): (event: ReactPointerEvent) => void {
	const insidePresses = useRef(new WeakSet<Event>());
	const onCloseRef = useRef(onClose);
	onCloseRef.current = onClose;

	useEffect(() => {
		if (!enabled) {
			return undefined;
		}
		const timeouts = new Set<ReturnType<typeof setTimeout>>();

		const handlePointerDown = (event: PointerEvent): void => {
			const timeout = setTimeout(() => {
				timeouts.delete(timeout);
				if (!insidePresses.current.has(event) && !doesPressKeepPanelsOpen(event)) {
					onCloseRef.current();
				}
			});
			timeouts.add(timeout);
		};

		document.addEventListener('pointerdown', handlePointerDown, true);
		return (): void => {
			document.removeEventListener('pointerdown', handlePointerDown, true);
			timeouts.forEach(clearTimeout);
		};
	}, [enabled]);

	return useCallback((event: ReactPointerEvent): void => {
		insidePresses.current.add(event.nativeEvent);
	}, []);
}
