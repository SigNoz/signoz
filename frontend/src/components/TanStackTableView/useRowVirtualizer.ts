import type { RefObject } from 'react';
import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import type { Range, Virtualizer } from '@tanstack/react-virtual';
import { observeElementRect, useVirtualizer } from '@tanstack/react-virtual';

const DEFAULT_ROW_HEIGHT = 36;

/** Rows stay rendered this far past both edges of the viewport. */
const OVERSCAN_PX = 500;

type TableVirtualizer = Virtualizer<HTMLDivElement, HTMLTableRowElement>;

interface UseRowVirtualizerOptions {
	count: number;
	scrollerRef: RefObject<HTMLDivElement | null>;
	headRef: RefObject<HTMLTableSectionElement | null>;
}

export function useRowVirtualizer({
	count,
	scrollerRef,
	headRef,
}: UseRowVirtualizerOptions): TableVirtualizer {
	const virtualizerRef = useRef<TableVirtualizer | null>(null);
	const [rowHeight, setRowHeight] = useState(DEFAULT_ROW_HEIGHT);

	const estimateSize = useCallback((): number => rowHeight, [rowHeight]);

	// The virtualizer reads `estimateSize` again only when `getItemKey` changes.
	// eslint-disable-next-line react-hooks/exhaustive-deps
	const getItemKey = useCallback((index: number): number => index, [rowHeight]);

	// The sticky header covers the top of the scroller, so rows are visible only below it.
	const observeRowsRect = useCallback(
		(
			instance: TableVirtualizer,
			onChange: (rect: { width: number; height: number }) => void,
		): (() => void) => {
			let scrollerRect = { width: 0, height: 0 };
			const report = (): void => {
				onChange({
					width: scrollerRect.width,
					height: Math.max(
						0,
						scrollerRect.height - (headRef.current?.offsetHeight ?? 0),
					),
				});
			};

			const unobserveScroller = observeElementRect(instance, (rect) => {
				scrollerRect = rect;
				report();
			});

			const head = headRef.current;
			const headObserver = new ResizeObserver(report);
			if (head) {
				headObserver.observe(head);
			}

			return (): void => {
				unobserveScroller?.();
				headObserver.disconnect();
			};
		},
		[headRef],
	);

	const extractRange = useCallback(
		({ startIndex, endIndex }: Range) => {
			const sizeOf = (index: number): number =>
				virtualizerRef.current?.measurementsCache[index]?.size ??
				DEFAULT_ROW_HEIGHT;

			let start = startIndex;
			for (let above = 0; start > 0 && above < OVERSCAN_PX; start--) {
				above += sizeOf(start - 1);
			}

			let end = endIndex;
			for (let below = 0; end < count - 1 && below < OVERSCAN_PX; end++) {
				below += sizeOf(end + 1);
			}

			return Array.from({ length: end - start + 1 }, (_, i) => start + i);
		},
		[count],
	);

	const virtualizer = useVirtualizer<HTMLDivElement, HTMLTableRowElement>({
		count,
		getScrollElement: () => scrollerRef.current,
		estimateSize,
		getItemKey,
		observeElementRect: observeRowsRect,
		rangeExtractor: extractRange,
	});
	virtualizerRef.current = virtualizer;

	const hasRows = virtualizer.getVirtualItems().length > 0;

	// Rows not measured yet take the height of the first one. Changing it once the
	// table is scrolled would move the rows in view.
	useLayoutEffect(() => {
		// Read here, not from the render: its rows were measured since.
		const firstRow = virtualizer.getVirtualItems()[0];
		if (hasRows && firstRow && !virtualizer.scrollOffset) {
			setRowHeight(firstRow.size);
		}
	}, [count, hasRows, virtualizer]);

	// A row that matched the old estimate was never cached, so it follows the new one.
	useLayoutEffect(() => {
		virtualizer.elementsCache.forEach(virtualizer.measureElement);
	}, [virtualizer, rowHeight]);

	return virtualizer;
}
