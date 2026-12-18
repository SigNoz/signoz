import { Badge } from '@signozhq/ui/badge';
import type { TableColumnDef } from 'components/TanStackTableView';
import TanStackTable from 'components/TanStackTableView';
import { DATE_TIME_FORMATS } from 'constants/dateTimeFormats';

import { toRelativeTime } from '../NotificationChannels/utils/relativeTime';

import TemplateActionsMenu from './components/TemplateActionsMenu/TemplateActionsMenu';
import { SIGNAL_LABEL } from './constants';
import styles from './table.module.scss';
import type { NotificationTemplate } from './types';

export function getTemplateColumns(
	formatTimezoneAdjustedTimestamp: (date: string, format: string) => string,
	onDelete: (template: NotificationTemplate) => void,
): TableColumnDef<NotificationTemplate>[] {
	return [
		{
			id: 'name',
			header: 'Name',
			accessorKey: 'name',
			width: { default: '100%', min: '260px' },
			enableSort: false,
			enableResize: true,
			enableRemove: false,
			enableMove: false,
			cell: ({ row }): JSX.Element => (
				<div className={styles.nameCell}>
					<TanStackTable.Text
						title={row.name}
						data-testid={`template-row-${row.id}-name`}
					>
						{row.name}
					</TanStackTable.Text>
					{row.isDefault && (
						<Badge
							variant="outlined"
							color="primary"
							testId={`template-row-${row.id}-default`}
						>
							Default
						</Badge>
					)}
					{row.type === 'managed' && (
						<Badge
							variant="outlined"
							color="secondary"
							testId={`template-row-${row.id}-managed`}
						>
							Managed
						</Badge>
					)}
				</div>
			),
		},
		{
			id: 'alertType',
			header: 'Signal',
			accessorKey: 'alertType',
			width: { default: '120px', min: '100px' },
			enableSort: false,
			enableResize: true,
			enableMove: false,
			cell: ({ row }): JSX.Element => (
				<TanStackTable.Text data-testid={`template-row-${row.id}-signal`}>
					{SIGNAL_LABEL[row.alertType]}
				</TanStackTable.Text>
			),
		},
		{
			id: 'description',
			header: 'Description',
			accessorKey: 'description',
			width: { default: '200px', min: '140px' },
			enableSort: false,
			enableResize: true,
			enableMove: false,
			cell: ({ row }): JSX.Element => (
				<TanStackTable.Text
					title={row.description}
					data-testid={`template-row-${row.id}-description`}
				>
					{row.description || '-'}
				</TanStackTable.Text>
			),
		},
		{
			id: 'createdBy',
			header: 'Created By',
			accessorKey: 'createdBy',
			width: { default: '160px', min: '120px' },
			enableSort: false,
			enableResize: true,
			enableMove: false,
			cell: ({ row }): JSX.Element => (
				<TanStackTable.Text
					title={row.createdBy}
					data-testid={`template-row-${row.id}-created-by`}
				>
					{row.createdBy || '-'}
				</TanStackTable.Text>
			),
		},
		{
			id: 'createdAt',
			header: 'Created At',
			accessorKey: 'createdAt',
			width: { default: '130px', min: '110px' },
			enableSort: false,
			enableResize: true,
			enableMove: false,
			cell: ({ row }): JSX.Element => (
				<TanStackTable.HoverTooltip
					rowId={row.id}
					title={
						row.createdAt &&
						formatTimezoneAdjustedTimestamp(
							row.createdAt,
							DATE_TIME_FORMATS.DASH_DATETIME,
						)
					}
				>
					<span className={styles.timeText}>
						{row.createdAt ? toRelativeTime(row.createdAt) : '-'}
					</span>
				</TanStackTable.HoverTooltip>
			),
		},
		{
			id: 'actions',
			header: (): JSX.Element => (
				<span className={styles.actionsHeader}>Actions</span>
			),
			accessorKey: 'id',
			width: { fixed: '96px', ignoreLastColumnFill: true },
			enableSort: false,
			enableResize: false,
			enableRemove: false,
			enableMove: false,
			pin: 'right',
			cell: ({ row }): JSX.Element => (
				<TemplateActionsMenu template={row} onDelete={onDelete} />
			),
		},
	];
}
