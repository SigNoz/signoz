import type { HTMLAttributes, ReactNode } from 'react';

export type VirtualListAlign = 'start' | 'center' | 'end';

export interface VirtualListLocation {
	index: number | 'LAST';
	align?: VirtualListAlign;
	behavior?: 'auto' | 'smooth';
}

export interface VirtualListHandle {
	scrollToIndex: (location: VirtualListLocation) => void;
}

type ScrollerProps = Omit<HTMLAttributes<HTMLDivElement>, 'children'> & {
	'data-testid'?: string;
};

export interface VirtualListProps<T> extends ScrollerProps {
	data: T[];
	/** Rows are memoized on the item and on this function, so keep it stable. */
	itemContent: (index: number, item: T) => ReactNode;
	/** Defaults to the index. Must keep its identity between renders, or every row is laid out again. */
	getItemKey?: (index: number, item: T) => string | number;
	/** Height in px a row counts for until it is measured. */
	estimatedItemSize: number;
	/** Rows kept mounted on each side of the viewport. */
	overscan?: number;
	/** Space in px between rows. */
	gap?: number;
	initialLocation?: Omit<VirtualListLocation, 'behavior'>;
	/** Keeps the row being read in place when rows are added above it. Needs `getItemKey`. */
	keepPositionOnPrepend?: boolean;
	header?: ReactNode;
	footer?: ReactNode;
	/** Runs when the first row mounts, once per first row. */
	onStartReached?: () => void;
	/** Runs when the last row mounts, once per row count. */
	onEndReached?: (lastIndex: number) => void;
	/** Distance in px from the end that still counts as the bottom. */
	atBottomThreshold?: number;
	onAtBottomChange?: (isAtBottom: boolean) => void;
	onTotalSizeChange?: (size: number) => void;
	scrollerRef?: (element: HTMLDivElement | null) => void;
}

export interface VirtualGridProps<T> extends ScrollerProps {
	data: T[];
	itemContent: (index: number, item: T) => ReactNode;
	getItemKey: (item: T) => string | number;
	/** Has to be a CSS grid: the columns and the row gap are read from it. */
	listClassName: string;
	itemClassName?: string;
}
