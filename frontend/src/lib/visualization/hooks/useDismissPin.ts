import {
	type PointerEvent as ReactPointerEvent,
	type RefObject,
	useEffect,
} from 'react';
import { useCloseOnOutsidePress } from 'hooks/useCloseOnOutsidePress';

/**
 * Lets go of a pinned tooltip on Escape, a press outside it, a wheel over the chart
 * or a scroll that moves the chart. The returned handler goes on the tooltip as
 * `onPointerDownCapture`, so a press inside it keeps the pin.
 */
export function useDismissPin(
	isPinned: boolean,
	onDismiss: () => void,
	chartRef: RefObject<HTMLElement>,
): (event: ReactPointerEvent) => void {
	useEffect((): (() => void) | undefined => {
		if (!isPinned) {
			return undefined;
		}
		const chart = chartRef.current;
		const onKeyDown = (event: KeyboardEvent): void => {
			if (event.key === 'Escape') {
				onDismiss();
			}
		};
		const onScroll = (event: Event): void => {
			// `window` can be the target, and it is no Node.
			if (chart && event.target instanceof Node && event.target.contains(chart)) {
				onDismiss();
			}
		};
		document.addEventListener('keydown', onKeyDown);
		window.addEventListener('scroll', onScroll, true);
		chart?.addEventListener('wheel', onDismiss, { passive: true });
		return (): void => {
			document.removeEventListener('keydown', onKeyDown);
			window.removeEventListener('scroll', onScroll, true);
			chart?.removeEventListener('wheel', onDismiss);
		};
	}, [isPinned, onDismiss, chartRef]);

	return useCloseOnOutsidePress(isPinned, onDismiss);
}
