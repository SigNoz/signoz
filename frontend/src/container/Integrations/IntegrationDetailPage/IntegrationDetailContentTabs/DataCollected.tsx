import { Typography } from '@signozhq/ui/typography';
import { BarChart, ScrollText } from '@signozhq/icons';

import DataCollectedTable from './DataCollectedTable';

import './IntegrationDetailContentTabs.styles.scss';

interface DataCollectedProps {
	logsData: Array<any>;
	metricsData: Array<any>;
}

function DataCollected(props: DataCollectedProps): JSX.Element {
	const { logsData, metricsData } = props;
	const logsColumns = [
		{
			key: 'name',
			title: 'Name',
		},
		{
			key: 'path',
			title: 'Path',
		},
		{
			key: 'type',
			title: 'Type',
		},
	];

	const metricsColumns = [
		{
			key: 'name',
			title: 'Name',
		},
		{
			key: 'type',
			title: 'Type',
		},
		{
			key: 'unit',
			title: 'Unit',
		},
	];

	return (
		<div className="integration-data-collected">
			<div className="logs-section">
				<div className="logs-heading">
					<ScrollText size={14} />
					<Typography
						variant="paragraph"
						size="base"
						weight="regular"
						color="inherit"
						as="span"
						textOverflow="wrap"
					>
						Logs
					</Typography>
				</div>
				<DataCollectedTable
					testId="integration-logs-table"
					columns={logsColumns}
					rows={logsData}
				/>
			</div>
			<div className="metrics-section">
				<div className="metrics-heading">
					<BarChart size={14} />
					<Typography
						variant="paragraph"
						size="base"
						weight="regular"
						color="inherit"
						as="span"
						textOverflow="wrap"
					>
						Metrics
					</Typography>
				</div>
				<DataCollectedTable
					testId="integration-metrics-table"
					columns={metricsColumns}
					rows={metricsData}
				/>
			</div>
		</div>
	);
}

export default DataCollected;
