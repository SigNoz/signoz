import { useVirtualizer } from '@tanstack/react-virtual';
import cx from 'classnames';
import {
	ForwardedRef,
	forwardRef,
	Key,
	ReactElement,
	Ref,
	useCallback,
	useImperativeHandle,
	useLayoutEffect,
	useRef,
} from 'react';

import { DEFAULT_OVERSCAN } from './constants';
import type {
	VirtualListHandle,
	VirtualListLocation,
	VirtualListProps,
} from './types';
import { useAtBottom } from './useAtBottom';
import { useHeaderHeight } from './useHeaderHeight';
import { useReachedEdges } from './useReachedEdges';
import VirtualListRow from './VirtualListRow';

import styles from './VirtualList.module.scss';

function VirtualList<T>(
	{
		data,
		itemContent,
		getItemKey,
		estimatedItemSize,
		overscan = DEFAULT_OVERSCAN,
		gap = 0,
		initialLocation,
		keepPositionOnPrepend = false,
		header,
		footer,
		onStartReached,
		onEndReached,
		atBottomThreshold = 0,
		onAtBottomChange,
		onTotalSizeChange,
		scrollerRef: onScrollerChange,
		className,
		...scrollerProps
	}: VirtualListProps<T>,
	ref: ForwardedRef<VirtualListHandle>,
): JSX.Element {
	const scrollerRef = useRef<HTMLDivElement | null>(null);
	const headerRef = useRef<HTMLDivElement>(null);
	const sizerRef = useRef<HTMLDivElement>(null);

	const setScroller = useCallback(
		(element: HTMLDivElement | null): void => {
			scrollerRef.current = element;
			onScrollerChange?.(element);
		},
		[onScrollerChange],
	);

	const getKey = useCallback(
		(index: number) => getItemKey?.(index, data[index]) ?? index,
		[getItemKey, data],
	);

	const scrollMargin = useHeaderHeight(headerRef, scrollerRef);
	const initialIndex =
		initialLocation?.index === 'LAST'
			? data.length - 1
			: (initialLocation?.index ?? 0);

	const virtualizer = useVirtualizer<HTMLDivElement, HTMLDivElement>({
		count: data.length,
		getScrollElement: () => scrollerRef.current,
		estimateSize: () => estimatedItemSize,
		getItemKey: getItemKey ? getKey : undefined,
		overscan,
		gap,
		scrollMargin,
		initialOffset: Math.max(0, initialIndex) * (estimatedItemSize + gap),
		anchorTo: keepPositionOnPrepend ? 'end' : 'start',
		// Below any distance: 'end' would otherwise also pin the list to its end when a row grows.
		scrollEndThreshold: -1,
	});

	const scrollToIndex = useCallback(
		({ index, align = 'start', behavior }: VirtualListLocation): void => {
			virtualizer.scrollToIndex(
				index === 'LAST' ? virtualizer.options.count - 1 : index,
				{ align, behavior },
			);
		},
		[virtualizer],
	);

	useImperativeHandle(ref, () => ({ scrollToIndex }), [scrollToIndex]);

	useLayoutEffect(() => {
		if (initialLocation && initialIndex > 0) {
			scrollToIndex(initialLocation);
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	const items = virtualizer.getVirtualItems();
	const totalSize = virtualizer.getTotalSize();

	useLayoutEffect(() => {
		onTotalSizeChange?.(totalSize);
	}, [onTotalSizeChange, totalSize]);

	useReachedEdges({ items, count: data.length, onStartReached, onEndReached });
	useAtBottom({
		scrollerRef,
		sizerRef,
		threshold: atBottomThreshold,
		onChange: onAtBottomChange,
	});

	return (
		<div
			// oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- lets the keyboard scroll it
			tabIndex={0}
			{...scrollerProps}
			ref={setScroller}
			className={cx(styles.scroller, className)}
			data-virtual-scroller
		>
			{header && <div ref={headerRef}>{header}</div>}
			<div ref={sizerRef} className={styles.sizer} style={{ height: totalSize }}>
				<div
					className={styles.rows}
					style={{ top: (items[0]?.start ?? scrollMargin) - scrollMargin }}
				>
					{items.map(({ key, index }) => (
						<VirtualListRow
							key={key as Key}
							index={index}
							item={data[index]}
							gap={index === data.length - 1 ? 0 : gap}
							itemContent={itemContent}
							measureElement={virtualizer.measureElement}
						/>
					))}
				</div>
			</div>
			{footer}
		</div>
	);
}

export default forwardRef(VirtualList) as <T>(
	props: VirtualListProps<T> & { ref?: Ref<VirtualListHandle> },
) => ReactElement;
