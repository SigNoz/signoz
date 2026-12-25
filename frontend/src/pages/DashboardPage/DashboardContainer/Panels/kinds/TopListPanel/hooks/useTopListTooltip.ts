import { type MouseEvent as ReactMouseEvent, useCallback, useRef } from 'react';
import { usePortalTooltip } from 'lib/visualization/hooks/usePortalTooltip';

interface TopListTooltip {
	/** The hovered row's key, or null when the tooltip is hidden. */
	rowKey: string | null;
	top?: number;
	left?: number;
	show: (rowKey: string, event: ReactMouseEvent<HTMLElement>) => void;
	hide: () => void;
	/** Hides the tooltip when the pointer is over the list but not on a row. */
	hideOffRow: (event: ReactMouseEvent<HTMLElement>) => void;
	/** The element the tooltip is positioned against. */
	listRef: (element: HTMLElement | null) => void;
	containerBounds: { left: number; top: number };
}

/** One tooltip for the whole list, following the pointer the way the chart tooltips do. */
export function useTopListTooltip(): TopListTooltip {
	const {
		tooltipOpen,
		tooltipData,
		tooltipTop,
		tooltipLeft,
		showTooltip,
		hideTooltip,
		containerRef,
		containerBounds,
	} = usePortalTooltip<string>();

	// Read at event time so `show` stays stable for the memoised rows.
	const boundsRef = useRef(containerBounds);
	boundsRef.current = containerBounds;

	const show = useCallback(
		(rowKey: string, event: ReactMouseEvent<HTMLElement>): void => {
			const { left, top } = boundsRef.current;
			showTooltip({
				tooltipData: rowKey,
				tooltipLeft: event.clientX - left,
				tooltipTop: event.clientY - top,
			});
		},
		[showTooltip],
	);

	const hideOffRow = useCallback(
		(event: ReactMouseEvent<HTMLElement>): void => {
			if (!(event.target as Element).closest('[data-row-index]')) {
				hideTooltip();
			}
		},
		[hideTooltip],
	);

	return {
		rowKey: tooltipOpen ? (tooltipData ?? null) : null,
		top: tooltipTop,
		left: tooltipLeft,
		show,
		hide: hideTooltip,
		hideOffRow,
		listRef: containerRef,
		containerBounds,
	};
}
