import { useVirtualizer } from '@tanstack/react-virtual';
import cx from 'classnames';
import { useLayoutEffect, useRef, useState } from 'react';

import { DEFAULT_OVERSCAN } from './constants';
import type { VirtualGridProps } from './types';
import { useGridMetrics } from './useGridMetrics';

import styles from './VirtualList.module.scss';

/** Equal-height items in as many columns as the caller's CSS grid fits. */
export default function VirtualGrid<T>({
	data,
	itemContent,
	getItemKey,
	listClassName,
	itemClassName,
	className,
	...scrollerProps
}: VirtualGridProps<T>): JSX.Element {
	const scrollerRef = useRef<HTMLDivElement>(null);
	const gridRef = useRef<HTMLDivElement>(null);
	const [hasItems, setHasItems] = useState(false);
	const { columns, rowGap, rowHeight } = useGridMetrics(gridRef, hasItems);

	const virtualizer = useVirtualizer<HTMLDivElement, HTMLDivElement>({
		count: Math.ceil(data.length / columns),
		getScrollElement: () => scrollerRef.current,
		estimateSize: () => rowHeight,
		overscan: DEFAULT_OVERSCAN,
		gap: rowGap,
	});

	useLayoutEffect(() => {
		virtualizer.measure();
	}, [virtualizer, rowHeight]);

	const rows = virtualizer.getVirtualItems();
	const firstIndex = (rows[0]?.index ?? 0) * columns;
	const items = data.slice(firstIndex, firstIndex + rows.length * columns);

	useLayoutEffect(() => {
		setHasItems(items.length > 0);
	}, [items.length]);

	return (
		<div
			// oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- lets the keyboard scroll it
			tabIndex={0}
			{...scrollerProps}
			ref={scrollerRef}
			className={cx(styles.scroller, className)}
			data-virtual-scroller
		>
			<div className={styles.sizer} style={{ height: virtualizer.getTotalSize() }}>
				<div
					ref={gridRef}
					className={cx(styles.rows, listClassName)}
					style={{ top: rows[0]?.start ?? 0 }}
				>
					{items.map((item, offset) => (
						<div
							key={getItemKey(item)}
							className={itemClassName}
							data-index={firstIndex + offset}
						>
							{itemContent(firstIndex + offset, item)}
						</div>
					))}
				</div>
			</div>
		</div>
	);
}
