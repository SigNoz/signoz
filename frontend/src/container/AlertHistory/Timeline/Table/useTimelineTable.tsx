import { Ellipsis } from '@signozhq/icons';
import { Tooltip } from '@signozhq/ui/tooltip';
import { Button } from '@signozhq/ui/button';
import { TableColumnDef } from 'components/TanStackTableView';
import { DATE_TIME_FORMATS } from 'constants/dateTimeFormats';
import { ConditionalAlertPopover } from 'container/AlertHistory/AlertPopover/AlertPopover';
import { TIMELINE_TIME_FIELD } from 'container/AlertHistory/constants';
import { TimestampInput } from 'hooks/useTimezoneFormatter/useTimezoneFormatter';
import AlertLabels from 'pages/AlertDetails/AlertHeader/AlertLabels/AlertLabels';
import AlertState from 'pages/AlertDetails/AlertHeader/AlertState/AlertState';
import { AlertRuleTimelineTableResponse } from 'types/api/alerts/def';

const STATIC_COLUMN: Pick<
	TableColumnDef<AlertRuleTimelineTableResponse>,
	'enableMove' | 'enableResize' | 'enableRemove' | 'canBeHidden'
> = {
	enableMove: false,
	enableResize: false,
	enableRemove: false,
	canBeHidden: false,
};

function RowActions({
	record,
}: {
	record: AlertRuleTimelineTableResponse;
}): JSX.Element {
	if (
		!record.relatedTracesLink &&
		!record.relatedLogsLink &&
		!record.relatedAuditLogsLink &&
		!record.relatedAITracesLink
	) {
		return (
			<Tooltip title="No links available for this item">
				<Button
					icon
					aria-label="No links available for this item"
					variant="ghost"
					color="secondary"
					size="md"
					disabled
					disabledTooltip={undefined}
					testId="timeline-row-actions"
				>
					<Ellipsis className="dropdown-icon" size="md" />
				</Button>
			</Tooltip>
		);
	}

	return (
		<ConditionalAlertPopover
			relatedTracesLink={record.relatedTracesLink ?? ''}
			relatedLogsLink={record.relatedLogsLink ?? ''}
			relatedAuditLogsLink={record.relatedAuditLogsLink ?? ''}
			relatedAITracesLink={record.relatedAITracesLink ?? ''}
		>
			<Button
				icon
				variant="ghost"
				color="secondary"
				size="md"
				testId="timeline-row-actions"
				aria-label="Row actions"
			>
				<Ellipsis className="dropdown-icon" size="md" />
			</Button>
		</ConditionalAlertPopover>
	);
}

export const timelineTableColumns = ({
	formatTimezoneAdjustedTimestamp,
}: {
	formatTimezoneAdjustedTimestamp: (
		input: TimestampInput,
		format?: string,
	) => string;
}): TableColumnDef<AlertRuleTimelineTableResponse>[] => [
	{
		...STATIC_COLUMN,
		id: 'state',
		header: 'STATE',
		accessorKey: 'state',
		enableSort: true,
		width: { fixed: 140 },
		cell: ({ row }): JSX.Element => (
			<AlertState state={row.state} showLabel testId="timeline-row-state" />
		),
	},
	{
		...STATIC_COLUMN,
		id: 'labels',
		header: 'LABELS',
		accessorKey: 'labels',
		width: { default: '100%' },
		cell: ({ row }): JSX.Element => (
			<AlertLabels labels={row.labels} testId="timeline-row-labels" />
		),
	},
	{
		...STATIC_COLUMN,
		id: TIMELINE_TIME_FIELD,
		header: 'CREATED AT',
		accessorKey: TIMELINE_TIME_FIELD,
		width: { fixed: 200 },
		cell: ({ row }): JSX.Element => (
			<div
				className="alert-rule__created-at"
				data-testid="timeline-row-created-at"
			>
				{formatTimezoneAdjustedTimestamp(
					row[TIMELINE_TIME_FIELD],
					DATE_TIME_FORMATS.DASH_DATETIME,
				)}
			</div>
		),
	},
	{
		...STATIC_COLUMN,
		id: 'actions',
		header: () => <div className="timeline-table__actions">ACTIONS</div>,
		width: { fixed: 140, ignoreLastColumnFill: true },
		cell: ({ row: record }): JSX.Element => (
			<div className="timeline-table__actions">
				<RowActions record={record} />
			</div>
		),
	},
];
