import { Tooltip } from '@signozhq/ui/tooltip';
import { Popover, usePopoverHandle } from '@signozhq/ui/popover';
import { Button } from '@signozhq/ui/button';
import { Switch } from '@signozhq/ui/switch';
import { Typography } from '@signozhq/ui/typography';
import { ArrowDown, ArrowUp, Check, Columns3 } from '@signozhq/icons';

import logEvent from 'api/common/logEvent';
import {
	DashboardtypesListOrderDTO,
	DashboardtypesListSortDTO,
} from 'api/generated/services/sigNoz.schemas';
import { DashboardListEvents } from 'pages/DashboardsListPage/constants/events';

import {
	type DashboardDynamicColumns,
	useDashboardsListVisibleColumnsStore,
} from '../../store/useVisibleColumnsStore';

import styles from './ListHeader.module.scss';

interface Props {
	sortColumn: DashboardtypesListSortDTO;
	onSortChange: (column: DashboardtypesListSortDTO) => void;
	sortOrder: DashboardtypesListOrderDTO;
	onOrderChange: (order: DashboardtypesListOrderDTO) => void;
}

const SORT_LABELS: Record<DashboardtypesListSortDTO, string> = {
	[DashboardtypesListSortDTO.updated_at]: 'Last updated',
	[DashboardtypesListSortDTO.created_at]: 'Last created',
	[DashboardtypesListSortDTO.name]: 'Name',
};

// Created-at / created-by are always shown; only the "updated" columns toggle.
const METADATA_COLUMNS: {
	key: keyof DashboardDynamicColumns;
	label: string;
}[] = [
	{ key: 'updatedAt', label: 'Updated at' },
	{ key: 'updatedBy', label: 'Updated by' },
];

function ListHeader({
	sortColumn,
	onSortChange,
	sortOrder,
	onOrderChange,
}: Props): JSX.Element {
	const visibleColumns = useDashboardsListVisibleColumnsStore(
		(s) => s.visibleColumns,
	);
	const setVisibleColumns = useDashboardsListVisibleColumnsStore(
		(s) => s.setVisibleColumns,
	);

	const columnsPopover = usePopoverHandle();

	const metadataContent = (
		<div className={styles.metaPanel}>
			<Typography
				variant="uppercase"
				size="small"
				weight="bold"
				color="tertiary"
				as="span"
				display="inline-block"
				paddingTop={6}
				paddingRight={8}
				paddingBottom={3}
				paddingLeft={7}
				textOverflow="wrap"
			>
				Columns
			</Typography>
			{METADATA_COLUMNS.map((col) => (
				<div key={col.key} className={styles.metaRow}>
					<Typography
						variant="paragraph"
						size="base"
						weight="regular"
						color="secondary"
						as="span"
						textOverflow="wrap"
					>
						{col.label}
					</Typography>
					<Switch
						color="primary"
						textPlacement="right"
						value={visibleColumns[col.key]}
						testId={`metadata-toggle-${col.key}`}
						onChange={(checked): void => {
							void logEvent(DashboardListEvents.ColumnsToggled, {
								column: col.key,
								visible: checked,
							});
							setVisibleColumns({ ...visibleColumns, [col.key]: checked });
						}}
					/>
				</div>
			))}
		</div>
	);

	return (
		<div className={styles.wrapper}>
			<Typography
				variant="paragraph"
				size="base"
				weight="regular"
				color="secondary"
				as="span"
				textOverflow="wrap"
			>
				Results
			</Typography>
			<section className={styles.rightActions}>
				<Popover
					side="bottom"
					align="end"
					nativeButton
					trigger={
						<Button
							variant="outlined"
							color="secondary"
							size="sm"
							testId="sort-by"
							aria-label="Sort"
							suffix={
								sortOrder === DashboardtypesListOrderDTO.asc ? (
									<ArrowUp size={12} />
								) : (
									<ArrowDown size={12} />
								)
							}
						>
							<Typography
								variant="paragraph"
								size="base"
								weight="regular"
								color="tertiary"
								as="span"
								textOverflow="wrap"
							>
								Sort:
							</Typography>{' '}
							{SORT_LABELS[sortColumn]}{' '}
						</Button>
					}
				>
					<div className={styles.sortContent}>
						<Typography
							variant="uppercase"
							size="small"
							weight="bold"
							color="tertiary"
							as="span"
							display="inline-block"
							paddingTop={6}
							paddingRight={8}
							paddingBottom={3}
							paddingLeft={7}
							textOverflow="wrap"
						>
							Sort By
						</Typography>
						<Button
							size="md"
							variant="ghost"
							color="secondary"
							width="100%"
							onClick={(): void => onSortChange(DashboardtypesListSortDTO.name)}
							testId="sort-by-name"
							suffix={
								sortColumn === DashboardtypesListSortDTO.name ? (
									<Check size={14} />
								) : undefined
							}
						>
							Name
						</Button>
						<Button
							size="md"
							variant="ghost"
							color="secondary"
							width="100%"
							onClick={(): void => onSortChange(DashboardtypesListSortDTO.created_at)}
							testId="sort-by-last-created"
							suffix={
								sortColumn === DashboardtypesListSortDTO.created_at ? (
									<Check size={14} />
								) : undefined
							}
						>
							Last created
						</Button>
						<Button
							size="md"
							variant="ghost"
							color="secondary"
							width="100%"
							onClick={(): void => onSortChange(DashboardtypesListSortDTO.updated_at)}
							testId="sort-by-last-updated"
							suffix={
								sortColumn === DashboardtypesListSortDTO.updated_at ? (
									<Check size={14} />
								) : undefined
							}
						>
							Last updated
						</Button>
						<div className={styles.sortDivider} />
						<Typography
							variant="uppercase"
							size="small"
							weight="bold"
							color="tertiary"
							as="span"
							display="inline-block"
							paddingTop={6}
							paddingRight={8}
							paddingBottom={3}
							paddingLeft={7}
							textOverflow="wrap"
						>
							Order
						</Typography>
						<Button
							size="md"
							variant="ghost"
							color="secondary"
							width="100%"
							onClick={(): void => onOrderChange(DashboardtypesListOrderDTO.asc)}
							testId="sort-order-asc"
							suffix={
								sortOrder === DashboardtypesListOrderDTO.asc ? (
									<Check size={14} />
								) : undefined
							}
						>
							Ascending
						</Button>
						<Button
							size="md"
							variant="ghost"
							color="secondary"
							width="100%"
							onClick={(): void => onOrderChange(DashboardtypesListOrderDTO.desc)}
							testId="sort-order-desc"
							suffix={
								sortOrder === DashboardtypesListOrderDTO.desc ? (
									<Check size={14} />
								) : undefined
							}
						>
							Descending
						</Button>
					</div>
				</Popover>

				<Popover handle={columnsPopover} side="bottom" align="end">
					{metadataContent}
				</Popover>
				<Tooltip title="Columns">
					<span>
						<Popover.Trigger handle={columnsPopover} nativeButton>
							<Button
								variant="ghost"
								color="secondary"
								size="sm"
								icon
								aria-label="Columns"
								testId="configure-columns-trigger"
							>
								<Columns3 size={14} />
							</Button>
						</Popover.Trigger>
					</span>
				</Tooltip>
			</section>
		</div>
	);
}

export default ListHeader;
