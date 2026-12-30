import {
	type MouseEvent as ReactMouseEvent,
	useCallback,
	useState,
} from 'react';
import { Virtuoso } from 'react-virtuoso';

import type { TooltipRow } from './types';
import TooltipRowView from './TooltipRowView';

import Styles from './ChartTooltip.module.scss';

/** Past this many rows the list virtualises. */
const VIRTUAL_ROWS = 15;
const ROW_HEIGHT = 29;
/** About seven and a half rows while hovering; more once pinned, and it scrolls. */
const HOVER_MAX_HEIGHT = 234;
const PINNED_MAX_HEIGHT = 350;

interface TooltipRowListProps<D> {
	rows: TooltipRow<D>[];
	isPinned: boolean;
	onRowClick?: (row: TooltipRow<D>, event: ReactMouseEvent) => void;
}

const rowKey = (_: number, row: { id: string }): string => row.id;

export default function TooltipRowList<D>({
	rows,
	isPinned,
	onRowClick,
}: TooltipRowListProps<D>): JSX.Element {
	const [measuredHeight, setMeasuredHeight] = useState(0);

	const renderRow = useCallback(
		(row: TooltipRow<D>): JSX.Element => {
			const view = <TooltipRowView row={row} />;
			return onRowClick ? (
				<button
					type="button"
					className={Styles.rowButton}
					data-testid="chart-tooltip-row-button"
					onClick={(event): void => onRowClick(row, event)}
				>
					{view}
				</button>
			) : (
				view
			);
		},
		[onRowClick],
	);

	const renderItem = useCallback(
		(_: number, row: TooltipRow<D>): JSX.Element => renderRow(row),
		[renderRow],
	);

	if (rows.length <= VIRTUAL_ROWS) {
		return (
			<div className={Styles.rows} data-testid="chart-tooltip-rows">
				{rows.map((row) => (
					<div key={row.id}>{renderRow(row)}</div>
				))}
			</div>
		);
	}

	const height = Math.ceil(
		Math.min(
			measuredHeight || rows.length * ROW_HEIGHT,
			isPinned ? PINNED_MAX_HEIGHT : HOVER_MAX_HEIGHT,
		),
	);
	return (
		<Virtuoso
			className={Styles.virtualRows}
			data-testid="chart-tooltip-rows"
			data={rows}
			style={{ height }}
			totalListHeightChanged={setMeasuredHeight}
			computeItemKey={rowKey}
			itemContent={renderItem}
		/>
	);
}
