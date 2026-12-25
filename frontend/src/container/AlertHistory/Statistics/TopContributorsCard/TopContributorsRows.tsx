import { HTMLAttributes } from 'react';
import { Table, TableColumnsType as ColumnsType } from 'antd';
import { Progress } from '@signozhq/ui/progress';
import logEvent from 'api/common/logEvent';
import { ConditionalAlertPopover } from 'container/AlertHistory/AlertPopover/AlertPopover';
import AlertLabels from 'pages/AlertDetails/AlertHeader/AlertLabels/AlertLabels';
import PaginationInfoText from 'periscope/components/PaginationInfoText/PaginationInfoText';
import {
	AlertRuleStats,
	AlertRuleTimelineTableResponse,
	AlertRuleTopContributors,
} from 'types/api/alerts/def';

function TopContributorsRows({
	topContributors,
	totalCurrentTriggers,
}: {
	topContributors: AlertRuleTopContributors[];
	totalCurrentTriggers: AlertRuleStats['totalCurrentTriggers'];
}): JSX.Element {
	const columns: ColumnsType<AlertRuleTopContributors> = [
		{
			title: 'labels',
			dataIndex: 'labels',
			key: 'labels',
			width: '51%',
			render: (
				labels: AlertRuleTopContributors['labels'],
				record,
			): JSX.Element => (
				<ConditionalAlertPopover
					relatedTracesLink={record.relatedTracesLink}
					relatedLogsLink={record.relatedLogsLink}
					relatedAuditLogsLink={record.relatedAuditLogsLink}
					relatedAITracesLink={record.relatedAITracesLink}
				>
					<div>
						<AlertLabels labels={labels} />
					</div>
				</ConditionalAlertPopover>
			),
		},
		{
			title: 'progressBar',
			dataIndex: 'count',
			key: 'progressBar',
			width: '39%',
			render: (count: AlertRuleTopContributors['count'], record): JSX.Element => (
				<ConditionalAlertPopover
					relatedTracesLink={record.relatedTracesLink}
					relatedLogsLink={record.relatedLogsLink}
					relatedAuditLogsLink={record.relatedAuditLogsLink}
					relatedAITracesLink={record.relatedAITracesLink}
				>
					<div className="top-contributors-progress">
						<Progress
							percent={(count / totalCurrentTriggers) * 100}
							showInfo={false}
							color="primary"
						/>
					</div>
				</ConditionalAlertPopover>
			),
		},
		{
			title: 'count',
			dataIndex: 'count',
			key: 'count',
			width: '10%',
			render: (count: AlertRuleTopContributors['count'], record): JSX.Element => (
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
						{count}/{totalCurrentTriggers}
					</div>
				</ConditionalAlertPopover>
			),
		},
	];

	const handleRowClick = (
		record: AlertRuleTopContributors,
	): HTMLAttributes<AlertRuleTimelineTableResponse> & {
		'data-testid': string;
	} => ({
		'data-testid': 'top-contributors-row',
		onClick: (): void => {
			logEvent('Alert history: Top contributors row: Clicked', {
				labels: record.labels,
			});
		},
	});

	return (
		<Table
			rowClassName="contributors-row"
			rowKey={(row): string => `top-contributor-${row.fingerprint}`}
			onRow={handleRowClick}
			columns={columns}
			showHeader={false}
			dataSource={topContributors}
			pagination={
				topContributors.length > 10 ? { showTotal: PaginationInfoText } : false
			}
		/>
	);
}

export default TopContributorsRows;
