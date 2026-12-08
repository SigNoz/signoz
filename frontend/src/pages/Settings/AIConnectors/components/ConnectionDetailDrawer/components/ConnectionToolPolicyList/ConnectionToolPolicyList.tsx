import { useMemo, useState } from 'react';
import { Search } from '@signozhq/icons';
import { Input } from '@signozhq/ui/input';
import { ToggleGroup } from '@signozhq/ui/toggle-group';
import TanStackTable from 'components/TanStackTableView';
import {
	type BulkToolPolicyActionDTO,
	ConnectorToolPolicyDTO,
	type ConnectorToolSummaryDTO,
} from 'api/ai-assistant/connectors.types';

import BulkPolicyMenu from './components/BulkPolicyMenu/BulkPolicyMenu';
import { getToolPolicyColumns } from './toolPolicyColumns';
import { TOOLS_PAGE_SIZE } from 'pages/Settings/AIConnectors/constants';
import type { ToolPolicyFilter } from 'pages/Settings/AIConnectors/types';
import { filterConnectorTools } from 'pages/Settings/AIConnectors/utils';
import styles from './ConnectionToolPolicyList.module.scss';

interface ConnectionToolPolicyListProps {
	tools: ConnectorToolSummaryDTO[];
	isAdmin: boolean;
	isUpdating: boolean;
	onUpdateSinglePolicy: (
		toolName: string,
		policy: ConnectorToolPolicyDTO,
	) => void;
	onBulkAction: (action: BulkToolPolicyActionDTO) => void;
}

export default function ConnectionToolPolicyList({
	tools,
	isAdmin,
	isUpdating,
	onUpdateSinglePolicy,
	onBulkAction,
}: ConnectionToolPolicyListProps): JSX.Element {
	const [search, setSearch] = useState('');
	const [policyFilter, setPolicyFilter] = useState<ToolPolicyFilter>('all');
	const [page, setPage] = useState(1);

	const filteredTools = useMemo(
		() => filterConnectorTools(tools, search, policyFilter),
		[tools, search, policyFilter],
	);
	const pagedTools = useMemo(
		() =>
			filteredTools.slice((page - 1) * TOOLS_PAGE_SIZE, page * TOOLS_PAGE_SIZE),
		[filteredTools, page],
	);
	const columns = useMemo(
		() => getToolPolicyColumns({ isAdmin, onUpdateSinglePolicy }),
		[isAdmin, onUpdateSinglePolicy],
	);

	return (
		<section className={styles.section} data-testid="connector-tools-section">
			<div className={styles.header}>
				<h4 className={styles.heading}>Tool approval policies</h4>
				<p className={styles.caption}>
					<strong>Auto</strong> runs without prompting, <strong>Ask</strong> requires
					human approval in Noz chat before executing, and <strong>Off</strong> hides
					the tool from Noz.
				</p>
			</div>

			<div className={styles.filterBar}>
				<div className={styles.searchField}>
					<Input
						value={search}
						placeholder="Filter tools by name or description..."
						prefix={<Search size={13} />}
						testId="connector-tools-search"
						onChange={(e): void => {
							setSearch(e.target.value);
							setPage(1);
						}}
					/>
				</div>
				<ToggleGroup
					type="single"
					variant="outlined"
					color="secondary"
					size="sm"
					value={policyFilter}
					testId="connector-tools-filter"
					items={[
						{ value: 'all', label: 'All', testId: 'filter-policy-all' },
						{
							value: ConnectorToolPolicyDTO.auto,
							label: 'Auto',
							testId: 'filter-policy-auto',
						},
						{
							value: ConnectorToolPolicyDTO.ask,
							label: 'Ask',
							testId: 'filter-policy-ask',
						},
						{
							value: ConnectorToolPolicyDTO.off,
							label: 'Off',
							testId: 'filter-policy-off',
						},
					]}
					onChange={(next): void => {
						if (next) {
							setPolicyFilter(next as ToolPolicyFilter);
							setPage(1);
						}
					}}
				/>
				{isAdmin && (
					<BulkPolicyMenu isUpdating={isUpdating} onBulkAction={onBulkAction} />
				)}
			</div>

			{filteredTools.length === 0 ? (
				<p className={styles.empty}>No tools match the current filter.</p>
			) : (
				<TanStackTable<ConnectorToolSummaryDTO>
					// Remounting on a new filter takes the table back to its first page.
					key={`${search}|${policyFilter}`}
					data={pagedTools}
					columns={columns}
					getRowKey={(tool): string => tool.toolName}
					getRowTestId={(tool): string => `connector-tool-row-${tool.toolName}`}
					testId="connector-tools-list"
					disableVirtualScroll
					tableScrollerProps={{ className: styles.tableScroller }}
					pagination={{
						total: filteredTools.length,
						defaultLimit: TOOLS_PAGE_SIZE,
						showPageSize: false,
						showTotalCount: true,
						totalCountLabel: 'tools',
						onPageChange: setPage,
					}}
				/>
			)}
		</section>
	);
}
