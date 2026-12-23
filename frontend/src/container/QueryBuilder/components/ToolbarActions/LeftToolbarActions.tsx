import {
	ArrowUpToLine,
	Atom,
	Filter,
	SquareMousePointer,
	Terminal,
	Binoculars,
} from '@signozhq/icons';
import { Tooltip } from '@signozhq/ui/tooltip';
import { Button } from '@signozhq/ui/button';
import { ExplorerViews } from 'pages/LogsExplorer/utils';

import './ToolbarActions.styles.scss';

const SELECTED_VIEW = { variant: 'solid', color: 'primary' } as const;
const OTHER_VIEW = { variant: 'ghost', color: 'secondary' } as const;

interface LeftToolbarActionsProps {
	items: any;
	selectedView: string;
	onChangeSelectedView: (view: ExplorerViews) => void;
	showFilter: boolean;
	handleFilterVisibilityChange: () => void;
}

export default function LeftToolbarActions({
	items,
	selectedView,
	onChangeSelectedView,
	showFilter,
	handleFilterVisibilityChange,
}: LeftToolbarActionsProps): JSX.Element {
	const { clickhouse, list, timeseries, table, trace } = items;

	return (
		<div className="left-toolbar">
			{!showFilter && (
				<div className="filter-toggle">
					<Tooltip title="Show Filters">
						<Button
							variant="outlined"
							color="secondary"
							size="md"
							onClick={handleFilterVisibilityChange}
							aria-label="Show Filters"
							prefix={<Filter size={12} />}
						>
							<ArrowUpToLine size={12} style={{ transform: 'rotate(90deg)' }} />
						</Button>
					</Tooltip>
				</div>
			)}
			<div className="left-toolbar-query-actions">
				{list?.show && (
					<Tooltip title="List View">
						<Button
							{...(selectedView === list.key ? SELECTED_VIEW : OTHER_VIEW)}
							size="md"
							disabled={list.disabled}
							disabledTooltip={undefined}
							onClick={(): void => onChangeSelectedView(list.key)}
							testId="explorer-view-list"
							aria-pressed={selectedView === list.key}
							prefix={<SquareMousePointer size={14} data-testid="search-view" />}
						>
							List View
						</Button>
					</Tooltip>
				)}

				{trace?.show && (
					<Tooltip title="Trace View">
						<Button
							{...(selectedView === trace.key ? SELECTED_VIEW : OTHER_VIEW)}
							size="md"
							disabled={trace.disabled}
							disabledTooltip={undefined}
							onClick={(): void => onChangeSelectedView(trace.key)}
							testId="explorer-view-trace"
							aria-pressed={selectedView === trace.key}
							prefix={<SquareMousePointer size={14} data-testid="trace-view" />}
						>
							Trace View
						</Button>
					</Tooltip>
				)}

				{timeseries?.show && (
					<Tooltip title="Time Series">
						<Button
							{...(selectedView === timeseries.key ? SELECTED_VIEW : OTHER_VIEW)}
							size="md"
							disabled={timeseries.disabled}
							disabledTooltip={undefined}
							onClick={(): void => onChangeSelectedView(timeseries.key)}
							testId="explorer-view-timeseries"
							aria-pressed={selectedView === timeseries.key}
							prefix={<Atom size={14} data-testid="query-builder-view" />}
						>
							Time Series
						</Button>
					</Tooltip>
				)}

				{clickhouse?.show && (
					<Tooltip title="Clickhouse">
						<Button
							{...(selectedView === clickhouse.key ? SELECTED_VIEW : OTHER_VIEW)}
							size="md"
							disabled={clickhouse.disabled}
							disabledTooltip={undefined}
							onClick={(): void => onChangeSelectedView(clickhouse.key)}
							aria-pressed={selectedView === clickhouse.key}
							prefix={<Terminal size={14} data-testid="clickhouse-view" />}
						>
							Clickhouse
						</Button>
					</Tooltip>
				)}

				{table?.show && (
					<Tooltip title="Table">
						<Button
							{...(selectedView === table.key ? SELECTED_VIEW : OTHER_VIEW)}
							size="md"
							disabled={table.disabled}
							disabledTooltip={undefined}
							onClick={(): void => onChangeSelectedView(table.key)}
							testId="explorer-view-table"
							aria-pressed={selectedView === table.key}
							prefix={<Binoculars size={14} data-testid="query-builder-view-v2" />}
						>
							Table
						</Button>
					</Tooltip>
				)}
			</div>
		</div>
	);
}
