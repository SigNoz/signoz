import React, { useCallback, useRef } from 'react';
import { useDrag, useDrop } from 'react-dnd';

import { dragHandler, dropHandler } from './utils';

const DEFAULT_DRAG_TYPE = 'DraggableTableRow';

function DraggableTableRow({
	index,
	moveRow,
	dragType = DEFAULT_DRAG_TYPE,
	className,
	style,
	...restProps
}: DraggableTableRowProps): JSX.Element {
	const ref = useRef<HTMLTableRowElement>(null);

	const handleDrop = useCallback(
		(item: { index: number }) => {
			if (moveRow && index !== undefined) {
				moveRow(item.index, index);
			}
		},
		[moveRow, index],
	);

	const [, drop] = useDrop({
		accept: dragType,
		collect: dropHandler,
		drop: handleDrop,
	});

	const [, drag] = useDrag({
		type: dragType,
		item: { index },
		canDrag: Boolean(moveRow),
		collect: dragHandler,
	});
	drop(drag(ref));

	return (
		<tr ref={ref} className={className} style={{ ...style }} {...restProps} />
	);
}

interface DraggableTableRowProps extends React.HTMLAttributes<HTMLTableRowElement> {
	/** antd passes none of these to the expanded and placeholder rows. */
	index?: number;
	moveRow?: (dragIndex: number, hoverIndex: number) => void;
	dragType?: string;
}

export default DraggableTableRow;
