import { useMemo, useState } from 'react';
import { Progress } from '@signozhq/ui/progress';
import logEvent from 'api/common/logEvent';
import TanStackTable, {
	type TableColumnDef,
} from 'components/TanStackTableView';
import { ConditionalAlertPopover } from 'container/AlertHistory/AlertPopover/AlertPopover';
import AlertLabels from 'pages/AlertDetails/AlertHeader/AlertLabels/AlertLabels';
import PaginationInfoText from 'periscope/components/PaginationInfoText/PaginationInfoText';
import { AlertRuleStats, AlertRuleTopContributors } from 'types/api/alerts/def';

const PAGE_SIZE = 10;

type ContributorRow = AlertRuleTopContributors & {
	totalCurrentTriggers: AlertRuleStats['totalCurrentTriggers'];
};

const STATIC_COLUMN: Pick<
	TableColumnDef<ContributorRow>,
	'enableMove' | 'enableResize' | 'enableRemove' | 'canBeHidden'
> = {
	enableMove: false,
	enableResize: false,
	enableRemove: false,
	canBeHidden: false,
};

function TopContributorsRows({
	topContributors,
	totalCurrentTriggers,
}: {
	topContributors: AlertRuleTopContributors[];
	totalCurrentTriggers: AlertRuleStats['totalCurrentTriggers'];
}): JSX.Element {
	const [page, setPage] = useState(1);
	// Cells re-render only when their row changes, so the total travels in the row.
	const rows = useMemo<ContributorRow[]>(
		() =>
			topContributors
				.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
				.map((contributor) => ({ ...contributor, totalCurrentTriggers })),
		[topContributors, page, totalCurrentTriggers],
	);
	const columns: TableColumnDef<ContributorRow>[] = [
		{
			...STATIC_COLUMN,
			id: 'labels',
			header: 'labels',
			width: { default: '62%', min: 0 },
			cell: ({ row: record }): JSX.Element => (
				<ConditionalAlertPopover
					relatedTracesLink={record.relatedTracesLink}
					relatedLogsLink={record.relatedLogsLink}
					relatedAuditLogsLink={record.relatedAuditLogsLink}
					relatedAITracesLink={record.relatedAITracesLink}
				>
					<div>
						<AlertLabels labels={record.labels} />
					</div>
				</ConditionalAlertPopover>
			),
		},
		{
			...STATIC_COLUMN,
			id: 'progressBar',
			header: 'progressBar',
			width: { default: '38%', min: 0 },
			cell: ({ row: record }): JSX.Element => (
				<ConditionalAlertPopover
					relatedTracesLink={record.relatedTracesLink}
					relatedLogsLink={record.relatedLogsLink}
					relatedAuditLogsLink={record.relatedAuditLogsLink}
					relatedAITracesLink={record.relatedAITracesLink}
				>
					<div className="top-contributors-progress">
						<Progress
							percent={(record.count / record.totalCurrentTriggers) * 100}
							showInfo={false}
							color="primary"
						/>
					</div>
				</ConditionalAlertPopover>
			),
		},
		{
			...STATIC_COLUMN,
			id: 'count',
			header: 'count',
			width: { fixed: 120, ignoreLastColumnFill: true },
			cell: ({ row: record }): JSX.Element => (
				<ConditionalAlertPopover
					relatedTracesLink={record.relatedTracesLink}
					relatedLogsLink={record.relatedLogsLink}
					relatedAuditLogsLink={record.relatedAuditLogsLink}
					relatedAITracesLink={record.relatedAITracesLink}
				>
					<div
						className="total-contribution"
						data-testid="top-contributors-row-count"
					>
						{record.count}/{record.totalCurrentTriggers}
					</div>
				</ConditionalAlertPopover>
			),
		},
	];

	const handleRowClick = (record: AlertRuleTopContributors): void => {
		logEvent('Alert history: Top contributors row: Clicked', {
			labels: record.labels,
		});
	};

	const total = topContributors.length;
	const isPaginated = total > PAGE_SIZE;

	return (
		<TanStackTable<ContributorRow>
			className="top-contributors-table"
			getRowClassName={(): string => 'contributors-row'}
			getRowKey={(row): string => `top-contributor-${row.fingerprint}`}
			getRowTestId={(): string => 'top-contributors-row'}
			onRowClick={handleRowClick}
			columns={columns}
			showHeader={false}
			disableVirtualScroll
			data={rows}
			pagination={
				isPaginated
					? {
							total,
							defaultLimit: PAGE_SIZE,
							showPageSize: false,
							onPageChange: setPage,
						}
					: undefined
			}
			prefixPaginationContent={
				isPaginated
					? PaginationInfoText(total, [
							(page - 1) * PAGE_SIZE + 1,
							Math.min(page * PAGE_SIZE, total),
						])
					: undefined
			}
		/>
	);
}

export default TopContributorsRows;
