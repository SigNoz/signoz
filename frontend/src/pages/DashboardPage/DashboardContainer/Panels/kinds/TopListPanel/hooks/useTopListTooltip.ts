import {
	type FC,
	type MouseEvent as ReactMouseEvent,
	useCallback,
	useEffect,
	useRef,
	useState,
} from 'react';
import { useTooltip, useTooltipInPortal } from '@visx/tooltip';
import type { TooltipInPortalProps } from '@visx/tooltip/lib/hooks/useTooltipInPortal';

/** Above the dashboard grid, like the chart tooltips. */
const TOOLTIP_Z_INDEX = 1000;

interface TopListTooltip {
	/** The pinned or hovered row's key, or null when the tooltip is hidden. */
	rowKey: string | null;
	isPinned: boolean;
	top?: number;
	left?: number;
	show: (rowKey: string, event: ReactMouseEvent<HTMLElement>) => void;
	/** Hides a hovering tooltip; a pinned one stays. */
	hide: () => void;
	/** Hides a hovering tooltip when the pointer is over the list but not on a row. */
	hideOffRow: (event: ReactMouseEvent<HTMLElement>) => void;
	/**
	 * Holds the tooltip on a row at a viewport point until dismissed. `returnFocus`
	 * is the row a keyboard pin came from: focus moves into the actions, then back.
	 */
	pin: (
		rowKey: string,
		at: { x: number; y: number },
		returnFocus?: HTMLElement,
	) => void;
	/** Lets go of a pinned tooltip and hides it. */
	dismiss: () => void;
	/** The element the tooltip is positioned against. */
	listRef: (element: HTMLElement | null) => void;
	/** The tooltip itself: a press inside it keeps the pin. */
	tooltipRef: (element: HTMLElement | null) => void;
	TooltipInPortal: FC<TooltipInPortalProps>;
}

/**
 * One tooltip for the whole list, following the pointer the way the chart
 * tooltips do. A click pins it on its row; Escape, a press outside or a scroll
 * lets go.
 */
export function useTopListTooltip(): TopListTooltip {
	const {
		tooltipOpen,
		tooltipData,
		tooltipTop,
		tooltipLeft,
		showTooltip,
		hideTooltip,
	} = useTooltip<string>();
	const { containerRef, containerBounds, TooltipInPortal } = useTooltipInPortal({
		scroll: true,
		detectBounds: true,
		zIndex: TOOLTIP_Z_INDEX,
	});
	const [pinnedKey, setPinnedKey] = useState<string | null>(null);
	const isPinned = pinnedKey !== null;

	// Read at event time so the handlers stay stable for the memoised rows.
	const boundsRef = useRef(containerBounds);
	boundsRef.current = containerBounds;
	const pinnedRef = useRef(isPinned);
	pinnedRef.current = isPinned;
	const tooltipElementRef = useRef<HTMLElement | null>(null);
	const listElementRef = useRef<HTMLElement | null>(null);
	const returnFocusRef = useRef<HTMLElement | null>(null);

	const place = useCallback(
		(rowKey: string, x: number, y: number): void => {
			const { left, top } = boundsRef.current;
			showTooltip({
				tooltipData: rowKey,
				tooltipLeft: x - left,
				tooltipTop: y - top,
			});
		},
		[showTooltip],
	);

	const show = useCallback(
		(rowKey: string, event: ReactMouseEvent<HTMLElement>): void => {
			if (!pinnedRef.current) {
				place(rowKey, event.clientX, event.clientY);
			}
		},
		[place],
	);

	const hide = useCallback((): void => {
		if (!pinnedRef.current) {
			hideTooltip();
		}
	}, [hideTooltip]);

	const hideOffRow = useCallback(
		(event: ReactMouseEvent<HTMLElement>): void => {
			if (!(event.target as Element).closest('[data-row-index]')) {
				hide();
			}
		},
		[hide],
	);

	const pin = useCallback(
		(
			rowKey: string,
			at: { x: number; y: number },
			returnFocus?: HTMLElement,
		): void => {
			place(rowKey, at.x, at.y);
			returnFocusRef.current = returnFocus ?? null;
			setPinnedKey(rowKey);
		},
		[place],
	);

	const dismiss = useCallback((): void => {
		setPinnedKey(null);
		hideTooltip();
	}, [hideTooltip]);

	useEffect((): (() => void) | undefined => {
		if (!isPinned) {
			return undefined;
		}
		const onPointerDown = (event: PointerEvent): void => {
			if (!tooltipElementRef.current?.contains(event.target as Node)) {
				dismiss();
			}
		};
		const onKeyDown = (event: KeyboardEvent): void => {
			if (event.key === 'Escape') {
				dismiss();
			}
		};
		// A scroll that moves the list, from it or any ancestor; the tooltip's own keeps the pin.
		const onScroll = (event: Event): void => {
			const target = event.target as Node | null;
			if (
				target &&
				!tooltipElementRef.current?.contains(target) &&
				listElementRef.current &&
				target.contains(listElementRef.current)
			) {
				dismiss();
			}
		};
		document.addEventListener('pointerdown', onPointerDown, true);
		document.addEventListener('keydown', onKeyDown);
		window.addEventListener('scroll', onScroll, true);
		// The docked actions mount with the pin; focus them once they have.
		const frame = returnFocusRef.current
			? requestAnimationFrame((): void => {
					tooltipElementRef.current
						?.querySelector<HTMLElement>('button:not(:disabled)')
						?.focus();
				})
			: null;
		return (): void => {
			document.removeEventListener('pointerdown', onPointerDown, true);
			document.removeEventListener('keydown', onKeyDown);
			window.removeEventListener('scroll', onScroll, true);
			if (frame !== null) {
				cancelAnimationFrame(frame);
			}
			// Back to the row only when the closed actions left focus nowhere; a press
			// elsewhere keeps its own focus.
			const returnTo = returnFocusRef.current;
			returnFocusRef.current = null;
			if (
				returnTo?.isConnected &&
				(!document.activeElement || document.activeElement === document.body)
			) {
				returnTo.focus();
			}
		};
	}, [isPinned, dismiss]);

	const listRef = useCallback(
		(element: HTMLElement | null): void => {
			listElementRef.current = element;
			containerRef(element);
		},
		[containerRef],
	);

	const tooltipRef = useCallback((element: HTMLElement | null): void => {
		tooltipElementRef.current = element;
	}, []);

	return {
		rowKey: pinnedKey ?? (tooltipOpen ? (tooltipData ?? null) : null),
		isPinned,
		top: tooltipTop,
		left: tooltipLeft,
		show,
		hide,
		hideOffRow,
		pin,
		dismiss,
		listRef,
		tooltipRef,
		TooltipInPortal,
	};
}
