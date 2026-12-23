import type { ReactNode } from 'react';

export interface PipelineTableColumn<T> {
	key: string;
	title: string;
	align?: 'left' | 'center' | 'right';
	width?: number;
	render: (record: T) => ReactNode;
}

export interface PipelineTableExpandable<T> {
	expandedRowKeys: Array<string>;
	onExpand: (expanded: boolean, record: T) => void;
	renderExpandedRow: () => ReactNode;
}
