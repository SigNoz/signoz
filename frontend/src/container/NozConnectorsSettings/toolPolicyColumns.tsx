import { Badge } from '@signozhq/ui/badge';
import { ToggleGroup } from '@signozhq/ui/toggle-group';
import {
	ConnectorToolPolicyDTO,
	type ConnectorToolSummaryDTO,
} from 'api/ai-assistant/connectors.types';
import type { TableColumnDef } from 'components/TanStackTableView/types';

import {
	getPolicySourceLabel,
	isToolReadOnly,
} from 'pages/Settings/AIConnectors/utils';
import styles from './ConnectionToolPolicyList.module.scss';

interface ToolPolicyColumnsOptions {
	isAdmin: boolean;
	isUpdating: boolean;
	onUpdateSinglePolicy: (
		toolName: string,
		policy: ConnectorToolPolicyDTO,
	) => void;
}

export function getToolPolicyColumns({
	isAdmin,
	isUpdating,
	onUpdateSinglePolicy,
}: ToolPolicyColumnsOptions): TableColumnDef<ConnectorToolSummaryDTO>[] {
	return [
		{
			id: 'tool',
			header: 'Tool',
			enableMove: false,
			enableRemove: false,
			cell: ({ row }): JSX.Element => (
				<div className={styles.toolInfo}>
					<div className={styles.toolTitleRow}>
						<span className={styles.toolName}>{row.toolName}</span>
						{isToolReadOnly(row.annotations) && (
							<Badge color="success" variant="outlined">
								Read-only
							</Badge>
						)}
						<span className={styles.sourceLabel}>
							{getPolicySourceLabel(row.policySource)}
						</span>
					</div>
					{row.description && (
						<p className={styles.toolDescription}>{row.description}</p>
					)}
				</div>
			),
		},
		{
			id: 'policy',
			header: 'Policy',
			enableMove: false,
			enableRemove: false,
			enableResize: false,
			width: { fixed: 160, passLastColumnFill: true },
			cell: ({ row }): JSX.Element => (
				<ToggleGroup
					type="single"
					variant="outlined"
					color="secondary"
					size="sm"
					value={row.effectivePolicy}
					disabled={!isAdmin || isUpdating}
					disabledTooltip={
						isAdmin
							? 'Updating tool policy'
							: 'Only workspace admins can change tool policies'
					}
					testId={`tool-policy-group-${row.toolName}`}
					items={[
						{
							value: ConnectorToolPolicyDTO.auto,
							label: 'Auto',
							testId: `tool-policy-${row.toolName}-auto`,
						},
						{
							value: ConnectorToolPolicyDTO.ask,
							label: 'Ask',
							testId: `tool-policy-${row.toolName}-ask`,
						},
						{
							value: ConnectorToolPolicyDTO.off,
							label: 'Off',
							testId: `tool-policy-${row.toolName}-off`,
						},
					]}
					onChange={(next): void => {
						if (next && next !== row.effectivePolicy) {
							onUpdateSinglePolicy(row.toolName, next as ConnectorToolPolicyDTO);
						}
					}}
				/>
			),
		},
	];
}
