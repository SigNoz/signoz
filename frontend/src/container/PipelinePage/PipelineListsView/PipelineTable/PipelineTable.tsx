import { Fragment, ReactNode } from 'react';
import { Typography } from '@signozhq/ui/typography';
import cx from 'classnames';
import DraggableTableRow from 'components/DraggableTableRow';
import Empty from 'periscope/components/Empty/Empty';

import TableExpandIcon from '../TableComponents/TableExpandIcon';
import { PipelineTableColumn, PipelineTableExpandable } from './types';

import styles from './PipelineTable.module.scss';

interface PipelineTableProps<T> {
	columns: Array<PipelineTableColumn<T>>;
	data: Array<T>;
	onMoveRow: (dragIndex: number, hoverIndex: number) => void;
	expandable?: PipelineTableExpandable<T>;
	footer?: ReactNode;
	isNested?: boolean;
	rowTestId?: string;
	testId?: string;
}

function getAlignClassName(
	align?: PipelineTableColumn<unknown>['align'],
): string {
	return cx(
		align === 'center' && styles.alignCenter,
		align === 'right' && styles.alignRight,
	);
}

function PipelineTable<T extends { id?: string }>({
	columns,
	data,
	onMoveRow,
	expandable,
	footer,
	isNested = false,
	rowTestId,
	testId,
}: PipelineTableProps<T>): JSX.Element {
	const columnCount = columns.length + (expandable ? 1 : 0);

	return (
		<div
			className={cx(styles.wrapper, isNested && styles.nested)}
			data-testid={testId}
		>
			<table className={styles.table}>
				{!isNested && (
					<thead>
						<tr>
							{expandable && (
								<th
									scope="col"
									aria-label="Expand row"
									className={cx(styles.headerCell, styles.expandCell)}
								/>
							)}
							{columns.map(({ key, title, align, width }) => (
								<th
									key={key}
									scope="col"
									className={cx(styles.headerCell, getAlignClassName(align))}
									style={{ width }}
								>
									<Typography
										variant="paragraph"
										size="base"
										weight="bold"
										color="inherit"
										as="span"
										textOverflow="visible"
									>
										{title}
									</Typography>
								</th>
							))}
						</tr>
					</thead>
				)}
				<tbody>
					{data.map((record, index) => {
						const isExpanded =
							!!record.id && !!expandable?.expandedRowKeys.includes(record.id);

						return (
							<Fragment key={record.id ?? index}>
								<DraggableTableRow
									index={index}
									moveRow={onMoveRow}
									data-row-key={record.id}
									data-testid={rowTestId}
								>
									{expandable && (
										<td className={cx(styles.cell, styles.expandCell)}>
											<TableExpandIcon
												expanded={isExpanded}
												record={record}
												onExpand={(): void => expandable.onExpand(!isExpanded, record)}
											/>
										</td>
									)}
									{columns.map(({ key, align, width, render }) => (
										<td
											key={key}
											className={cx(styles.cell, getAlignClassName(align))}
											style={{ width }}
										>
											{render(record)}
										</td>
									))}
								</DraggableTableRow>
								{expandable && isExpanded && (
									<tr>
										<td colSpan={columnCount} className={styles.expandedCell}>
											{expandable.renderExpandedRow()}
										</td>
									</tr>
								)}
							</Fragment>
						);
					})}
					{data.length === 0 && !isNested && (
						<tr>
							<td colSpan={columnCount} className={styles.cell}>
								<Empty image={Empty.PRESENTED_IMAGE_SIMPLE} />
							</td>
						</tr>
					)}
				</tbody>
			</table>
			{footer && <div className={styles.footer}>{footer}</div>}
		</div>
	);
}

export default PipelineTable;
