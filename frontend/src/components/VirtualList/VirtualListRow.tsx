import { memo, ReactNode } from 'react';

import styles from './VirtualList.module.scss';

interface VirtualListRowProps<T> {
	index: number;
	item: T;
	gap: number;
	itemContent: (index: number, item: T) => ReactNode;
	measureElement: (element: HTMLDivElement | null) => void;
}

function VirtualListRow<T>({
	index,
	item,
	gap,
	itemContent,
	measureElement,
}: VirtualListRowProps<T>): JSX.Element {
	return (
		<div
			ref={measureElement}
			className={styles.row}
			data-index={index}
			style={gap ? { marginBottom: gap } : undefined}
		>
			{itemContent(index, item)}
		</div>
	);
}

export default memo(VirtualListRow) as typeof VirtualListRow;
