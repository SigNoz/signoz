import { useMemo } from 'react';
import { Search } from '@signozhq/icons';
import { Input } from '@signozhq/ui/input';
import { ToggleGroup } from '@signozhq/ui/toggle-group';
import { Typography } from '@signozhq/ui/typography';
import TanStackTable, {
	useRecoverFromEmptyPage,
} from 'components/TanStackTableView';
import {
	type BulkToolPolicyActionDTO,
	ConnectorToolPolicyDTO,
	type ConnectorToolSummaryResponseDTO,
} from '@signozhq/noz-client';

import BulkPolicyMenu from './components/BulkPolicyMenu/BulkPolicyMenu';
import { useToolPolicyListParams } from './hooks/useToolPolicyListParams';
import { getToolPolicyColumns } from './toolPolicyColumns';
import {
	AI_CONNECTORS_PARAMS,
	TOOLS_PAGE_SIZE,
} from 'pages/Settings/AIConnectors/constants';
import type { ToolPolicyFilter } from 'pages/Settings/AIConnectors/types';
import { filterConnectorTools } from 'pages/Settings/AIConnectors/utils';
import styles from './ConnectionToolPolicyList.module.scss';

interface ConnectionToolPolicyListProps {
	tools: ConnectorToolSummaryResponseDTO[];
	connectionId: string;
	isUpdating: boolean;
	onUpdateSinglePolicy: (
		toolName: string,
		policy: ConnectorToolPolicyDTO,
	) => void;
	onBulkAction: (action: BulkToolPolicyActionDTO) => void;
}

export default function ConnectionToolPolicyList({
	tools,
	connectionId,
	isUpdating,
	onUpdateSinglePolicy,
	onBulkAction,
}: ConnectionToolPolicyListProps): JSX.Element {
	const { search, policyFilter, page, setSearch, setPolicyFilter, setPage } =
		useToolPolicyListParams();

	const filteredTools = useMemo(
		() => filterConnectorTools(tools, search, policyFilter),
		[tools, search, policyFilter],
	);
	const pagedTools = useMemo(
		() =>
			filteredTools.slice((page - 1) * TOOLS_PAGE_SIZE, page * TOOLS_PAGE_SIZE),
		[filteredTools, page],
	);
	useRecoverFromEmptyPage({
		page,
		pageSize: TOOLS_PAGE_SIZE,
		rowCount: pagedTools.length,
		total: filteredTools.length,
		isFetching: false,
		setPage,
	});
	const columns = useMemo(
		() => getToolPolicyColumns({ connectionId, onUpdateSinglePolicy }),
		[connectionId, onUpdateSinglePolicy],
	);

	return (
		<section className={styles.section} data-testid="connector-tools-section">
			<div className={styles.header}>
				<Typography
					as="h4"
					variant="label"
					size="medium"
					weight="medium"
					color="main"
					textOverflow="wrap"
				>
					Tool approval policies
				</Typography>
				<Typography
					as="p"
					variant="paragraph"
					size="base"
					weight="regular"
					color="tertiary"
					textOverflow="wrap"
				>
					<Typography
						as="span"
						variant="paragraph"
						size="base"
						weight="bold"
						color="inherit"
						textOverflow="wrap"
					>
						Auto
					</Typography>{' '}
					runs without prompting,{' '}
					<Typography
						as="span"
						variant="paragraph"
						size="base"
						weight="bold"
						color="inherit"
						textOverflow="wrap"
					>
						Ask
					</Typography>{' '}
					requires human approval in Noz chat before executing, and{' '}
					<Typography
						as="span"
						variant="paragraph"
						size="base"
						weight="bold"
						color="inherit"
						textOverflow="wrap"
					>
						Off
					</Typography>{' '}
					hides the tool from Noz.
				</Typography>
			</div>

			<div className={styles.filterBar}>
				<div className={styles.searchField}>
					<Input
						value={search}
						placeholder="Filter tools by name or description..."
						prefix={<Search size={13} />}
						testId="connector-tools-search"
						onChange={(e): void => setSearch(e.target.value)}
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
						}
					}}
				/>
				<BulkPolicyMenu
					connectionId={connectionId}
					isUpdating={isUpdating}
					onBulkAction={onBulkAction}
				/>
			</div>

			{filteredTools.length === 0 ? (
				<div className={styles.empty}>
					<Typography
						as="p"
						align="center"
						variant="paragraph"
						size="base"
						weight="regular"
						color="tertiary"
						textOverflow="wrap"
					>
						No tools match the current filter.
					</Typography>
				</div>
			) : (
				<TanStackTable<ConnectorToolSummaryResponseDTO>
					data={pagedTools}
					columns={columns}
					getRowKey={(tool): string => tool.toolName}
					getRowTestId={(tool): string => `connector-tool-row-${tool.toolName}`}
					testId="connector-tools-list"
					disableVirtualScroll
					tableScrollerProps={{ className: styles.tableScroller }}
					enableQueryParams={{ page: AI_CONNECTORS_PARAMS.TOOL_PAGE }}
					pagination={{
						total: filteredTools.length,
						defaultLimit: TOOLS_PAGE_SIZE,
						showPageSize: false,
						showTotalCount: true,
						totalCountLabel: 'tools',
					}}
				/>
			)}
		</section>
	);
}
