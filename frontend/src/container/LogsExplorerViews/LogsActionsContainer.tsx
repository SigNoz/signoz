import { ReactNode, useState } from 'react';
import { Skeleton } from '@signozhq/ui/skeleton';
import { Switch } from '@signozhq/ui/switch';
import { Typography } from '@signozhq/ui/typography';
import { SavedviewtypesSourceDTO } from 'api/generated/services/sigNoz.schemas';
import DownloadOptionsMenu from 'components/DownloadOptionsMenu/DownloadOptionsMenu';
import FieldsSelector from 'components/FieldsSelector';
import LogsFormatOptionsMenu from 'components/LogsFormatOptionsMenu/LogsFormatOptionsMenu';
import ListViewOrderBy from 'components/OrderBy/ListViewOrderBy';
import { LOCALSTORAGE } from 'constants/localStorage';
import { useOptionsMenu } from 'container/OptionsMenu';
import { LOGS_REQUIRED_COLUMNS } from 'container/OptionsMenu/constants';
import { ArrowUp10, Minus } from '@signozhq/icons';
import { DataSource, StringOperators } from 'types/common/queryBuilder';

function LogsActionsContainer({
	listQuery,
	showFrequencyChart,
	handleToggleFrequencyChart,
	logsCount,
	isLogsCountLoading,
	orderBy,
	onOrderChange,
	explorerActions,
}: {
	listQuery: any;
	showFrequencyChart: boolean;
	handleToggleFrequencyChart: () => void;
	logsCount?: number;
	isLogsCountLoading?: boolean;
	orderBy: string;
	onOrderChange: (value: string) => void;
	explorerActions: ReactNode;
}): JSX.Element {
	const { options, config } = useOptionsMenu({
		storageKey: LOCALSTORAGE.LOGS_LIST_OPTIONS,
		sourcePage: SavedviewtypesSourceDTO.logs,
		aggregateOperator: listQuery?.aggregateOperator || StringOperators.NOOP,
	});

	const [isFieldsSelectorOpen, setIsFieldsSelectorOpen] = useState(false);

	const formatItems = [
		{
			key: 'raw',
			label: 'Raw',
			data: {
				title: 'max lines per row',
			},
		},
		{
			key: 'list',
			label: 'Default',
		},
		{
			key: 'table',
			label: 'Column',
			data: {
				title: 'columns',
			},
		},
	];

	return (
		<div className="logs-actions-container">
			<div className="tab-options">
				<div className="tab-options-left">
					<div className="frequency-chart-view-controller">
						<Typography
							variant="paragraph"
							size="base"
							weight="regular"
							color="inherit"
							as="span"
							textOverflow="wrap"
						>
							Frequency chart
						</Typography>
						<Switch
							color="primary"
							textPlacement="right"
							value={showFrequencyChart}
							onChange={handleToggleFrequencyChart}
							testId="logs-frequency-chart-toggle"
						/>
						{showFrequencyChart && isLogsCountLoading && (
							<span data-testid="logs-count-loading">
								<Skeleton.Input size="sm" width={64} />
							</span>
						)}
						{showFrequencyChart && !isLogsCountLoading && logsCount !== undefined && (
							<Typography
								variant="paragraph"
								size="base"
								weight="regular"
								color="secondary"
								as="span"
								textOverflow="wrap"
								testId="logs-count"
							>
								{`${logsCount.toLocaleString('en-US')} ${logsCount === 1 ? 'log' : 'logs'}`}
							</Typography>
						)}
					</div>
				</div>

				<div className="tab-options-right">
					{explorerActions}
					<div className="order-by-container">
						<div className="order-by-label">
							Order by <Minus size={14} /> <ArrowUp10 size={14} />
						</div>

						<ListViewOrderBy
							value={orderBy}
							onChange={onOrderChange}
							dataSource={DataSource.LOGS}
						/>
					</div>
					<div className="download-options-container">
						<DownloadOptionsMenu
							dataSource={DataSource.LOGS}
							selectedColumns={options?.selectColumns}
						/>
					</div>
					<div className="format-options-container">
						<LogsFormatOptionsMenu
							items={formatItems}
							selectedOptionFormat={options.format}
							config={config}
							onOpenColumns={(): void => setIsFieldsSelectorOpen(true)}
						/>
					</div>
				</div>
			</div>
			{config.fieldsSelector && (
				<FieldsSelector
					isOpen={isFieldsSelectorOpen}
					title="Edit columns"
					fields={config.fieldsSelector.value}
					onFieldsChange={config.fieldsSelector.onFieldsChange}
					onClose={(): void => setIsFieldsSelectorOpen(false)}
					signal={DataSource.LOGS}
					requiredFields={LOGS_REQUIRED_COLUMNS}
					allowCustomFields
				/>
			)}
		</div>
	);
}

export default LogsActionsContainer;
