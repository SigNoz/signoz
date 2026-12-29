import { Badge } from '@signozhq/ui/badge';
import { Tooltip } from '@signozhq/ui/tooltip';
import { NotificationtemplatetypesTemplateTypeDTO as TemplateType } from 'api/generated/services/sigNoz.schemas';
import type { TableColumnDef } from 'components/TanStackTableView';
import TanStackTable from 'components/TanStackTableView';
import { DATE_TIME_FORMATS } from 'constants/dateTimeFormats';
import { toRelativeTime } from 'utils/relativeTime';

import TemplateActionsMenu from './components/TemplateActionsMenu/TemplateActionsMenu';
import { SIGNAL_LABEL } from './constants';
import {
	DEFAULT_BADGE_TOOLTIP,
	IN_USE_BADGE_TOOLTIP,
	MANAGED_BADGE_TOOLTIP,
} from './table.constants';
import styles from './table.module.scss';
import type { NotificationTemplate } from './types';
import { isTemplateInUse } from './utils';

type TemplateColumn = TableColumnDef<NotificationTemplate>;
type FormatTimestamp = (date: string, format: string) => string;

interface ColumnOptions {
	enableSort?: boolean;
}

interface TimeColumnOptions extends ColumnOptions {
	defaultVisibility?: boolean;
}

interface NameColumnOptions extends ColumnOptions {
	/** The body of the rule being edited; the template carrying it shows In use. */
	ruleBody?: string;
}

export const templateNameColumn = ({
	enableSort = false,
	ruleBody,
}: NameColumnOptions = {}): TemplateColumn => ({
	id: 'name',
	header: 'Name',
	accessorKey: 'name',
	width: { default: '100%', min: '260px' },
	enableSort,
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
			{isTemplateInUse(row, ruleBody) && (
				<Tooltip title={IN_USE_BADGE_TOOLTIP}>
					<span>
						<Badge
							textTransform="none"
							variant="outlined"
							color="success"
							testId={`template-row-${row.id}-in-use`}
						>
							In use
						</Badge>
					</span>
				</Tooltip>
			)}
			{row.isDefault && (
				<Tooltip title={DEFAULT_BADGE_TOOLTIP(row.alertType)}>
					<span>
						<Badge
							textTransform="none"
							variant="outlined"
							color="primary"
							testId={`template-row-${row.id}-default`}
						>
							Default
						</Badge>
					</span>
				</Tooltip>
			)}
			{row.type === TemplateType.managed && (
				<Tooltip title={MANAGED_BADGE_TOOLTIP}>
					<span>
						<Badge
							textTransform="none"
							variant="outlined"
							color="secondary"
							testId={`template-row-${row.id}-managed`}
						>
							Managed
						</Badge>
					</span>
				</Tooltip>
			)}
		</div>
	),
});

const signalColumn: TemplateColumn = {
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
};

export const templateDescriptionColumn: TemplateColumn = {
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
};

const createdByColumn: TemplateColumn = {
	id: 'createdBy',
	header: 'Created By',
	accessorKey: 'createdBy',
	width: { default: '160px', min: '120px' },
	defaultVisibility: false,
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
};

/** Relative time, with the exact one in the cell's tooltip. */
export const templateTimeColumn = (
	key: 'createdAt' | 'updatedAt',
	header: string,
	formatTimezoneAdjustedTimestamp: FormatTimestamp,
	{ enableSort = false, defaultVisibility }: TimeColumnOptions = {},
): TemplateColumn => ({
	id: key,
	header,
	accessorKey: key,
	width: { default: '130px', min: '110px' },
	defaultVisibility,
	enableSort,
	enableResize: true,
	enableMove: false,
	cell: ({ row }): JSX.Element => (
		<TanStackTable.HoverTooltip
			rowId={row.id}
			title={
				row[key] &&
				formatTimezoneAdjustedTimestamp(row[key], DATE_TIME_FORMATS.DASH_DATETIME)
			}
		>
			<span
				className={styles.timeText}
				data-testid={`template-row-${row.id}-${key}`}
			>
				{toRelativeTime(row[key])}
			</span>
		</TanStackTable.HoverTooltip>
	),
});

const actionsColumn = (
	onDelete: (template: NotificationTemplate) => void,
): TemplateColumn => ({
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
});

export function getTemplateColumns(
	formatTimezoneAdjustedTimestamp: FormatTimestamp,
	onDelete: (template: NotificationTemplate) => void,
): TemplateColumn[] {
	return [
		templateNameColumn({ enableSort: true }),
		signalColumn,
		templateDescriptionColumn,
		createdByColumn,
		templateTimeColumn(
			'createdAt',
			'Created At',
			formatTimezoneAdjustedTimestamp,
			{ enableSort: true, defaultVisibility: false },
		),
		templateTimeColumn(
			'updatedAt',
			'Updated At',
			formatTimezoneAdjustedTimestamp,
			{ enableSort: true, defaultVisibility: false },
		),
		actionsColumn(onDelete),
	];
}
