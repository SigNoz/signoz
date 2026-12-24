import {
	type FC,
	type MouseEvent as ReactMouseEvent,
	type PointerEvent as ReactPointerEvent,
	type RefObject,
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
} from 'react';
import { useTooltip, useTooltipInPortal } from '@visx/tooltip';
import { useDismissPin } from 'lib/visualization/hooks/useDismissPin';
import type { TooltipInPortalProps } from '@visx/tooltip/lib/hooks/useTooltipInPortal';

import type { TopListRow } from '../types';

interface TopListTooltip {
	/** The pinned or hovered row, unless the tooltip is hidden or the row is gone. */
	row?: TopListRow;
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
	/** The tooltip itself: a keyboard pin moves focus into it. */
	tooltipRef: RefObject<HTMLDivElement>;
	/** The tooltip's `onPointerDownCapture`: a press inside it keeps the pin. */
	onPressInside: (event: ReactPointerEvent) => void;
	TooltipInPortal: FC<TooltipInPortalProps>;
}

/**
 * One tooltip for the whole list, following the pointer the way the chart
 * tooltips do. A click pins it on its row while the data still has that row;
 * Escape, a press outside or a scroll lets go.
 */
export function useTopListTooltip(rows: TopListRow[]): TopListTooltip {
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
	});
	const [pinnedKey, setPinnedKey] = useState<string | null>(null);
	const pinnedRow = useMemo(
		() =>
			pinnedKey === null ? undefined : rows.find((row) => row.key === pinnedKey),
		[rows, pinnedKey],
	);
	const isPinned = pinnedRow !== undefined;
	const hoveredRow = useMemo(
		() => (tooltipOpen ? rows.find((row) => row.key === tooltipData) : undefined),
		[rows, tooltipOpen, tooltipData],
	);

	// Read at event time so the handlers stay stable for the memoised rows.
	const boundsRef = useRef(containerBounds);
	boundsRef.current = containerBounds;
	const pinnedRef = useRef(isPinned);
	pinnedRef.current = isPinned;
	const tooltipRef = useRef<HTMLDivElement>(null);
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
				setPinnedKey(null);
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

	const onPressInside = useDismissPin(isPinned, dismiss, listElementRef);

	useEffect((): (() => void) | undefined => {
		if (!isPinned) {
			return undefined;
		}
		// The docked actions mount with the pin; focus them once they have.
		const frame = returnFocusRef.current
			? requestAnimationFrame((): void => {
					tooltipRef.current
						?.querySelector<HTMLElement>('button:not(:disabled)')
						?.focus();
				})
			: null;
		return (): void => {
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
	}, [isPinned]);

	const listRef = useCallback(
		(element: HTMLElement | null): void => {
			listElementRef.current = element;
			containerRef(element);
		},
		[containerRef],
	);

	return {
		row: pinnedRow ?? hoveredRow,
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
		onPressInside,
		TooltipInPortal,
	};
}
