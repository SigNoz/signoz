import {
	ComponentPropsWithoutRef,
	memo,
	Ref,
	useCallback,
	useLayoutEffect,
} from 'react';
import cx from 'classnames';
import { useHoverIntent } from 'hooks/useHoverIntent';
import { isEqual } from 'lodash-es';

import {
	chromePerformanceTanstackTableBeginHover,
	chromePerformanceMeasureTanstackTable,
} from './perfDevtools';
import TanStackRowCells from './TanStackRow';
import {
	useClearRowHovered,
	useSetRowHovered,
} from './TanStackTableStateContext';
import { FlatItem, TableRowContext } from './types';

import tableStyles from './TanStackTable.module.scss';
import { chromePerformanceNow } from 'lib/chromePerformanceDevTools';

type TableRowProps<
	TData,
	TItemKey = string,
> = ComponentPropsWithoutRef<'tr'> & {
	item: FlatItem<TData>;
	context?: TableRowContext<TData, TItemKey>;
	measureRef?: Ref<HTMLTableRowElement>;
	'data-index': number;
};

function TanStackCustomTableRow<TData, TItemKey = string>({
	item,
	context,
	measureRef,
	...props
}: TableRowProps<TData, TItemKey>): JSX.Element {
	const renderStart = chromePerformanceNow();
	const rowId = item.row.id;
	const rowData = item.row.original;

	// Stable callbacks for hover state management
	const setHovered = useSetRowHovered(rowId);
	const clearHovered = useClearRowHovered(rowId);

	const { onHoverStart, onHoverEnd } = useHoverIntent(() =>
		context?.onRowHover?.(rowData),
	);

	const handleMouseEnter = useCallback((): void => {
		chromePerformanceTanstackTableBeginHover(rowId);
		setHovered();
		onHoverStart();
	}, [rowId, setHovered, onHoverStart]);

	const handleMouseLeave = useCallback((): void => {
		clearHovered();
		onHoverEnd();
	}, [clearHovered, onHoverEnd]);

	useLayoutEffect(() => {
		chromePerformanceMeasureTanstackTable('Row render', renderStart, {
			track: 'Row render',
			color: 'secondary',
			tooltipText: 'Row render + commit',
			properties: [
				['rowId', rowId],
				['kind', item.kind],
			],
		});
	});

	const isActive = context?.isRowActive?.(rowData) ?? false;

	if (item.kind === 'expansion') {
		return (
			<tr {...props} ref={measureRef} className={tableStyles.tableRowExpansion}>
				<TanStackRowCells
					row={item.row}
					itemKind={item.kind}
					isActive={isActive}
					isExpanded={item.isExpanded}
					canExpand={item.canExpand}
					context={context}
					hasSingleColumn={context?.hasSingleColumn ?? false}
					columnOrderKey={context?.columnOrderKey ?? ''}
					columnVisibilityKey={context?.columnVisibilityKey ?? ''}
				/>
			</tr>
		);
	}

	const extraClass = context?.getRowClassName?.(rowData) ?? '';
	const rowProps = context?.getRowProps?.(rowData);
	const rowStyle = context?.getRowStyle?.(rowData) ?? rowProps?.style;
	const enableAlternatingRowColors =
		context?.enableAlternatingRowColors ?? false;

	const rowClassName = cx(
		tableStyles.tableRow,
		isActive && tableStyles.tableRowActive,
		enableAlternatingRowColors &&
			(item.row.index % 2 === 0
				? tableStyles.tableRowEven
				: tableStyles.tableRowOdd),
		extraClass,
		rowProps?.className,
	);

	return (
		<tr
			{...props}
			{...rowProps}
			ref={measureRef}
			className={rowClassName}
			style={rowStyle}
			data-testid={context?.getRowTestId?.(rowData) ?? rowProps?.['data-testid']}
			onMouseEnter={(event): void => {
				handleMouseEnter();
				rowProps?.onMouseEnter?.(event);
			}}
			onMouseLeave={(event): void => {
				handleMouseLeave();
				rowProps?.onMouseLeave?.(event);
			}}
		>
			<TanStackRowCells
				row={item.row}
				itemKind={item.kind}
				isActive={isActive}
				isExpanded={item.isExpanded}
				canExpand={item.canExpand}
				context={context}
				hasSingleColumn={context?.hasSingleColumn ?? false}
				columnOrderKey={context?.columnOrderKey ?? ''}
				columnVisibilityKey={context?.columnVisibilityKey ?? ''}
			/>
		</tr>
	);
}

// Custom comparison - only re-render when row identity or computed values change
// This looks overkill but ensures the table is stable and doesn't re-render on every change
// If you add any new prop to context, remember to update this function
// eslint-disable-next-line sonarjs/cognitive-complexity
function areTableRowPropsEqual<TData, TItemKey = string>(
	prev: Readonly<TableRowProps<TData, TItemKey>>,
	next: Readonly<TableRowProps<TData, TItemKey>>,
): boolean {
	if (prev.item.row.id !== next.item.row.id) {
		return false;
	}
	if (prev.item.kind !== next.item.kind) {
		return false;
	}
	if (
		prev.item.row.index !== next.item.row.index ||
		prev.item.isExpanded !== next.item.isExpanded ||
		prev.item.canExpand !== next.item.canExpand
	) {
		return false;
	}

	const prevData = prev.item.row.original;
	const nextData = next.item.row.original;

	if (prevData !== nextData) {
		return false;
	}

	if (prev.context?.hasSingleColumn !== next.context?.hasSingleColumn) {
		return false;
	}
	if (prev.context?.columnOrderKey !== next.context?.columnOrderKey) {
		return false;
	}
	if (prev.context?.columnVisibilityKey !== next.context?.columnVisibilityKey) {
		return false;
	}
	if (prev.context?.columnDefs !== next.context?.columnDefs) {
		return false;
	}
	if (
		prev.context?.enableAlternatingRowColors !==
		next.context?.enableAlternatingRowColors
	) {
		return false;
	}

	if (prev.context?.getRowProps !== next.context?.getRowProps) {
		return false;
	}
	if (
		next.item.kind === 'expansion' &&
		(prev.context?.renderExpandedRow !== next.context?.renderExpandedRow ||
			prev.context?.colCount !== next.context?.colCount)
	) {
		return false;
	}

	if (prev.context !== next.context) {
		const prevActive = prev.context?.isRowActive?.(prevData) ?? false;
		const nextActive = next.context?.isRowActive?.(nextData) ?? false;
		if (prevActive !== nextActive) {
			return false;
		}

		const prevClass = prev.context?.getRowClassName?.(prevData) ?? '';
		const nextClass = next.context?.getRowClassName?.(nextData) ?? '';
		if (prevClass !== nextClass) {
			return false;
		}

		const prevTestId = prev.context?.getRowTestId?.(prevData) ?? '';
		const nextTestId = next.context?.getRowTestId?.(nextData) ?? '';
		if (prevTestId !== nextTestId) {
			return false;
		}

		const prevStyle = prev.context?.getRowStyle?.(prevData);
		const nextStyle = next.context?.getRowStyle?.(nextData);
		if (!isEqual(prevStyle, nextStyle)) {
			return false;
		}
	}

	return true;
}

export default memo(TanStackCustomTableRow, areTableRowPropsEqual as any) as <
	TData,
	TItemKey = string,
>(
	props: TableRowProps<TData, TItemKey>,
) => JSX.Element;
