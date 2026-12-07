import { useMemo, useState } from 'react';
import { Search, TriangleAlert } from '@signozhq/icons';
import { Badge } from '@signozhq/ui/badge';
import { Button } from '@signozhq/ui/button';
import { Callout } from '@signozhq/ui/callout';
import { Input } from '@signozhq/ui/input';
import { ToggleGroup } from '@signozhq/ui/toggle-group';
import {
	BulkToolPolicyActionDTO,
	ConnectorToolPolicyDTO,
	type ConnectorToolSummaryDTO,
} from 'api/ai-assistant/connectors.types';

import {
	filterConnectorTools,
	getPolicySourceLabel,
	isToolReadOnly,
	type ToolPolicyFilter,
} from './utils';
import styles from './ConnectionToolPolicyList.module.scss';

interface ConnectionToolPolicyListProps {
	tools: ConnectorToolSummaryDTO[];
	autoToolCount: number;
	softAutoToolsWarning: boolean;
	isAdmin: boolean;
	isUpdating: boolean;
	onUpdateSinglePolicy: (
		toolName: string,
		policy: ConnectorToolPolicyDTO,
	) => void;
	onBulkAction: (action: BulkToolPolicyActionDTO) => void;
}

const BULK_ACTIONS: { action: BulkToolPolicyActionDTO; label: string }[] = [
	{ action: BulkToolPolicyActionDTO.auto_read_only, label: 'Auto read-only' },
	{ action: BulkToolPolicyActionDTO.ask_all, label: 'Ask all' },
	{ action: BulkToolPolicyActionDTO.disable_all, label: 'Disable all' },
	{ action: BulkToolPolicyActionDTO.reset_defaults, label: 'Reset defaults' },
];

export default function ConnectionToolPolicyList({
	tools,
	autoToolCount,
	softAutoToolsWarning,
	isAdmin,
	isUpdating,
	onUpdateSinglePolicy,
	onBulkAction,
}: ConnectionToolPolicyListProps): JSX.Element {
	const [search, setSearch] = useState('');
	const [policyFilter, setPolicyFilter] = useState<ToolPolicyFilter>('all');

	const filteredTools = useMemo(
		() => filterConnectorTools(tools, search, policyFilter),
		[tools, search, policyFilter],
	);

	return (
		<section className={styles.section} data-testid="connector-tools-section">
			<div className={styles.header}>
				<div className={styles.titleRow}>
					<h4 className={styles.heading}>Tool approval policies</h4>
					<Badge color="secondary" variant="outlined">
						{autoToolCount} auto / {tools.length} total
					</Badge>
				</div>
				<p className={styles.caption}>
					<strong>Auto</strong> runs without prompting, <strong>Ask</strong> requires
					human approval in Noz chat before executing, and <strong>Off</strong> hides
					the tool from Noz.
				</p>
			</div>

			{softAutoToolsWarning && (
				<Callout
					color="warning"
					size="sm"
					icon={<TriangleAlert />}
					testId="connector-tools-soft-warning"
				>
					<strong>More than 16 auto tools enabled.</strong> Keeping a large number of
					external tools set to Auto increases prompt token overhead. Consider
					setting rarely used tools to Ask or Off.
				</Callout>
			)}

			{isAdmin && (
				<div className={styles.bulkBar}>
					{BULK_ACTIONS.map(({ action, label }) => (
						<Button
							key={action}
							size="sm"
							variant="outlined"
							color="secondary"
							disabled={isUpdating}
							disabledTooltip="Updating tool policies"
							testId={`bulk-policy-${action}`}
							onClick={(): void => onBulkAction(action)}
						>
							{label}
						</Button>
					))}
				</div>
			)}

			<div className={styles.filterBar}>
				<Input
					value={search}
					placeholder="Filter tools by name or description..."
					prefix={<Search size={13} />}
					testId="connector-tools-search"
					onChange={(e): void => setSearch(e.target.value)}
				/>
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
			</div>

			{filteredTools.length === 0 ? (
				<p className={styles.empty}>No tools match the current filter.</p>
			) : (
				<div className={styles.list} data-testid="connector-tools-list">
					{filteredTools.map((tool) => (
						<div
							key={tool.toolName}
							className={styles.toolRow}
							data-testid={`connector-tool-row-${tool.toolName}`}
						>
							<div className={styles.toolInfo}>
								<div className={styles.toolTitleRow}>
									<span className={styles.toolName}>{tool.toolName}</span>
									{isToolReadOnly(tool.annotations) && (
										<Badge color="success" variant="outlined">
											Read-only
										</Badge>
									)}
									<span className={styles.sourceLabel}>
										{getPolicySourceLabel(tool.policySource)}
									</span>
								</div>
								{tool.description && (
									<p className={styles.toolDescription}>{tool.description}</p>
								)}
							</div>

							<ToggleGroup
								type="single"
								variant="outlined"
								color="secondary"
								size="sm"
								value={tool.effectivePolicy}
								disabled={!isAdmin || isUpdating}
								disabledTooltip={
									isAdmin
										? 'Updating tool policy'
										: 'Only workspace admins can change tool policies'
								}
								testId={`tool-policy-group-${tool.toolName}`}
								items={[
									{
										value: ConnectorToolPolicyDTO.auto,
										label: 'Auto',
										testId: `tool-policy-${tool.toolName}-auto`,
									},
									{
										value: ConnectorToolPolicyDTO.ask,
										label: 'Ask',
										testId: `tool-policy-${tool.toolName}-ask`,
									},
									{
										value: ConnectorToolPolicyDTO.off,
										label: 'Off',
										testId: `tool-policy-${tool.toolName}-off`,
									},
								]}
								onChange={(next): void => {
									if (next && next !== tool.effectivePolicy) {
										onUpdateSinglePolicy(tool.toolName, next as ConnectorToolPolicyDTO);
									}
								}}
							/>
						</div>
					))}
				</div>
			)}
		</section>
	);
}
