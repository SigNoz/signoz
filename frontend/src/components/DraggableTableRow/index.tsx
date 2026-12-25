import React from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import cx from 'classnames';

import styles from './DraggableTableRow.module.scss';

type RowProps = React.HTMLAttributes<HTMLTableRowElement> & {
	'data-row-key'?: React.Key;
};

function SortableRow({
	className,
	style,
	children,
	...restProps
}: RowProps & { 'data-row-key': React.Key }): JSX.Element {
	const {
		listeners,
		setNodeRef,
		setActivatorNodeRef,
		transform,
		transition,
		isDragging,
	} = useSortable({ id: String(restProps['data-row-key']) });

	return (
		<tr
			{...restProps}
			ref={setNodeRef}
			className={cx(className, { [styles.dragging]: isDragging })}
			style={{
				...style,
				transform: CSS.Translate.toString(transform),
				transition,
			}}
			onPointerDown={(event): void => {
				// React bubbles events from portals (modals opened by a cell) to the row
				if (event.currentTarget.contains(event.target as Node)) {
					listeners?.onPointerDown(event);
				}
			}}
			onKeyDown={(event): void => {
				const target = event.target as HTMLElement;
				if (target.matches('[data-drag-handle]')) {
					setActivatorNodeRef(target);
					listeners?.onKeyDown(event);
				}
			}}
		>
			{children}
		</tr>
	);
}

// antd renders its expanded and empty rows through this component too, without a row key
function DraggableTableRow(props: RowProps): JSX.Element {
	const { 'data-row-key': rowKey } = props;

	if (rowKey === undefined) {
		return <tr {...props} />;
	}
	return <SortableRow {...props} data-row-key={rowKey} />;
}

export default DraggableTableRow;
