import type { HTMLAttributes, ReactNode } from 'react';

import type { ResizableHeaderProps } from './ResizableHeader';

export interface RecordColumn<T> {
	key: string;
	title: string;
	/** Field of the record the cell reads. */
	dataIndex: string;
	/** Width in px; without one the column takes the remaining width. */
	width?: number;
	/** Clips the cell to one line instead of wrapping it. */
	ellipsis?: boolean;
	/** Makes the column sortable; compares two records in ascending order. */
	sorter?: (a: T, b: T) => number;
	render?: (value: unknown, record: T, index: number) => ReactNode;
	onCell?: (record: T) => HTMLAttributes<HTMLElement>;
	onHeaderCell?: () => ResizableHeaderProps;
}
