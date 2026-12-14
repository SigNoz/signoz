import { Badge } from '@signozhq/ui/badge';
import type {
	ConnectorToolPolicyDTO,
	ConnectorToolSummaryResponseDTO,
} from '@signozhq/noz-client';
import TanStackTable from 'components/TanStackTableView';
import type { TableColumnDef } from 'components/TanStackTableView/types';

import { isToolReadOnly } from 'pages/Settings/AIConnectors/utils';
import styles from './ConnectionToolPolicyList.module.scss';
import ToolPolicyToggle from './components/ToolPolicyToggle/ToolPolicyToggle';

interface ToolPolicyColumnsOptions {
	connectionId: string;
	onUpdateSinglePolicy: (
		toolName: string,
		policy: ConnectorToolPolicyDTO,
	) => void;
}

export function getToolPolicyColumns({
	connectionId,
	onUpdateSinglePolicy,
}: ToolPolicyColumnsOptions): TableColumnDef<ConnectorToolSummaryResponseDTO>[] {
	return [
		{
			id: 'tool',
			header: 'Tool',
			width: { default: '100%' },
			enableMove: false,
			enableRemove: false,
			cell: ({ row }): JSX.Element => (
				<div className={styles.toolInfo}>
					<TanStackTable.Text className={styles.toolName} title={row.toolName}>
						{row.toolName}
					</TanStackTable.Text>
					{row.description && (
						<TanStackTable.Text
							className={styles.toolDescription}
							title={row.description}
						>
							{row.description}
						</TanStackTable.Text>
					)}
				</div>
			),
		},
		{
			id: 'access',
			header: 'Access',
			enableMove: false,
			enableRemove: false,
			enableResize: false,
			width: { fixed: 96 },
			cell: ({ row }): JSX.Element =>
				isToolReadOnly(row.annotations) ? (
					<Badge
						color="secondary"
						variant="outlined"
						textTransform="none"
						testId={`tool-access-${row.toolName}`}
					>
						Read
					</Badge>
				) : (
					<Badge
						color="warning"
						variant="outlined"
						textTransform="none"
						testId={`tool-access-${row.toolName}`}
					>
						Write
					</Badge>
				),
		},
		{
			id: 'policy',
			header: 'Policy',
			enableMove: false,
			enableRemove: false,
			enableResize: false,
			width: { fixed: 160, ignoreLastColumnFill: true },
			cell: ({ row }): JSX.Element => (
				<ToolPolicyToggle
					tool={row}
					connectionId={connectionId}
					onUpdateSinglePolicy={onUpdateSinglePolicy}
				/>
			),
		},
	];
}
