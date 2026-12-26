import type { MouseEvent } from 'react';
import { memo, useCallback } from 'react';
import { Row as TanStackRowModel } from '@tanstack/react-table';

import { TanStackRowCell } from './TanStackRowCell';
import { useIsRowHovered } from './TanStackTableStateContext';
import { TableRowContext } from './types';

import tableStyles from './TanStackTable.module.scss';

type TanStackRowCellsProps<TData, TItemKey = string> = {
	row: TanStackRowModel<TData>;
	context: TableRowContext<TData, TItemKey> | undefined;
	itemKind: 'row' | 'expansion';
	isActive: boolean;
	isExpanded: boolean;
	canExpand: boolean;
	hasSingleColumn: boolean;
	columnOrderKey: string;
	columnVisibilityKey: string;
};

function TanStackRowCellsInner<TData, TItemKey = string>({
	row,
	context,
	itemKind,
	isActive,
	isExpanded,
	canExpand,
	hasSingleColumn,
	columnOrderKey: _columnOrderKey,
	columnVisibilityKey: _columnVisibilityKey,
}: TanStackRowCellsProps<TData, TItemKey>): JSX.Element {
	const hasHovered = useIsRowHovered(row.id);
	const rowData = row.original;
	const visibleCells = row.getVisibleCells();
	const lastCellIndex = visibleCells.length - 1;

	// Stable references via destructuring, keep them as is
	const onRowClick = context?.onRowClick;
	const onRowClickNewTab = context?.onRowClickNewTab;
	const getRowKeyData = context?.getRowKeyData;
	const rowIndex = row.index;

	const handleClick = useCallback(
		(event: MouseEvent<HTMLTableCellElement>) => {
			// Fall back to an empty key so row clicks still fire for consumers
			// that don't provide getRowKey (e.g. Logs Explorer / Live Logs).
			const keyData = getRowKeyData?.(rowIndex);
			const itemKey = keyData?.itemKey ?? ('' as TItemKey);

			// Handle ctrl+click or cmd+click (open in new tab)
			if ((event.ctrlKey || event.metaKey) && onRowClickNewTab) {
				onRowClickNewTab(rowData, itemKey);
				return;
			}

			onRowClick?.(rowData, itemKey, { isActive });
		},
		[isActive, onRowClick, onRowClickNewTab, rowData, getRowKeyData, rowIndex],
	);

	if (itemKind === 'expansion') {
		const keyData = getRowKeyData?.(rowIndex);
		return (
			<td
				colSpan={context?.colCount ?? 1}
				className={tableStyles.tableCellExpansion}
			>
				{context?.renderExpandedRow?.(
					rowData,
					keyData?.finalKey ?? '',
					keyData?.groupMeta,
				)}
			</td>
		);
	}

	return (
		<>
			{visibleCells.map((cell, index) => {
				const isLastCell = index === lastCellIndex;
				return (
					<TanStackRowCell
						key={cell.id}
						cell={cell}
						hasSingleColumn={hasSingleColumn}
						isLastCell={isLastCell}
						hasHovered={hasHovered}
						isActive={isActive}
						isExpanded={isExpanded}
						canExpand={canExpand}
						rowData={rowData}
						onClick={handleClick}
						renderRowActions={context?.renderRowActions}
					/>
				);
			})}
		</>
	);
}

// Custom comparison - only re-render when row data changes
// If you add any new prop to context, remember to update this function
function areRowCellsPropsEqual<TData>(
	prev: Readonly<TanStackRowCellsProps<TData>>,
	next: Readonly<TanStackRowCellsProps<TData>>,
): boolean {
	return (
		prev.row.id === next.row.id &&
		prev.row.original === next.row.original &&
		prev.row.index === next.row.index &&
		prev.itemKind === next.itemKind &&
		prev.isActive === next.isActive &&
		prev.isExpanded === next.isExpanded &&
		prev.canExpand === next.canExpand &&
		prev.hasSingleColumn === next.hasSingleColumn &&
		prev.columnOrderKey === next.columnOrderKey &&
		prev.columnVisibilityKey === next.columnVisibilityKey &&
		prev.context?.columnDefs === next.context?.columnDefs &&
		prev.context?.onRowClick === next.context?.onRowClick &&
		prev.context?.onRowClickNewTab === next.context?.onRowClickNewTab &&
		prev.context?.columnDefs === next.context?.columnDefs &&
		prev.context?.getRowKeyData === next.context?.getRowKeyData &&
		prev.context?.renderRowActions === next.context?.renderRowActions &&
		(next.itemKind === 'row' ||
			prev.context?.renderExpandedRow === next.context?.renderExpandedRow) &&
		prev.context?.colCount === next.context?.colCount
	);
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const TanStackRowCells = memo(
	TanStackRowCellsInner,
	areRowCellsPropsEqual as any,
) as <T, TItemKey = string>(
	props: TanStackRowCellsProps<T, TItemKey>,
) => JSX.Element;

export default TanStackRowCells;
