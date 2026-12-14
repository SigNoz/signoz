import { useCallback, useState } from 'react';
import { CircleAlert, RefreshCw } from '@signozhq/icons';
import { AlertDialog } from '@signozhq/ui/alert-dialog';
import { Badge } from '@signozhq/ui/badge';
import { Button } from '@signozhq/ui/button';
import { Callout } from '@signozhq/ui/callout';
import { Drawer } from '@signozhq/ui/drawer';
import { Skeleton } from '@signozhq/ui/skeleton';
import { Typography } from '@signozhq/ui/typography';
import {
	BulkToolPolicyActionDTO,
	ConnectorStatusDTO,
	ConnectorToolPolicyDTO,
	type CatalogEntryDTO,
} from 'api/ai-assistant/connectors.types';
import { resolveAssistantError } from 'container/AIAssistant/utils/resolveAssistantError';

import DeleteConnectionButton from './components/DeleteConnectionButton/DeleteConnectionButton';
import ConnectionSettingsSection from './components/ConnectionSettingsSection/ConnectionSettingsSection';
import ConnectionToolPolicyList from './components/ConnectionToolPolicyList/ConnectionToolPolicyList';
import { useConnectionDetailActions } from './hooks/useConnectionDetailActions';
import { AIConnectorUpdateAction } from 'pages/Settings/AIConnectors/events';
import {
	formatLastChecked,
	getSiteLabel,
	getStatusBadgeConfig,
} from 'pages/Settings/AIConnectors/utils';
import styles from './ConnectionDetailDrawer.module.scss';

interface ConnectionDetailDrawerProps {
	connectionId: string | null;
	catalogByKey: Map<string, CatalogEntryDTO>;
	isAdmin: boolean;
	onClose: () => void;
}

export default function ConnectionDetailDrawer({
	connectionId,
	catalogByKey,
	isAdmin,
	onClose,
}: ConnectionDetailDrawerProps): JSX.Element {
	const [isDeleteOpen, setIsDeleteOpen] = useState(false);
	const {
		detailQuery,
		detail,
		isUpdating,
		isTesting,
		isRefreshing,
		runUpdate,
		handleTest,
		handleRefresh,
		handleDelete,
	} = useConnectionDetailActions(connectionId, (): void => {
		setIsDeleteOpen(false);
		onClose();
	});
	const catalogEntry = detail
		? catalogByKey.get(detail.connectorKey)
		: undefined;

	const statusBadge = detail ? getStatusBadgeConfig(detail.status) : null;

	const updateSinglePolicy = useCallback(
		(toolName: string, policy: ConnectorToolPolicyDTO): void => {
			void runUpdate(
				{ toolPolicies: { [toolName]: policy } },
				`Updated ${toolName} to ${policy}`,
				{
					action: AIConnectorUpdateAction.SetToolPolicy,
					attributes: { toolName, policy },
				},
			);
		},
		[runUpdate],
	);

	const applyBulkAction = useCallback(
		(action: BulkToolPolicyActionDTO): void => {
			void runUpdate(
				{ bulkToolPolicy: action },
				'Tool approval policies updated',
				{
					action: AIConnectorUpdateAction.BulkToolPolicy,
					attributes: { bulkAction: action },
				},
			);
		},
		[runUpdate],
	);

	return (
		<>
			<Drawer
				type="task"
				stack="overlay"
				open={Boolean(connectionId)}
				onClose={onClose}
				title={detail?.displayName ?? 'Connector details'}
				description={
					detail
						? `mcp__${detail.namespaceSlug}__* · ${getSiteLabel(
								catalogEntry,
								detail.providerSite,
							)}`
						: undefined
				}
				width="extra-wide"
				footerSuffix={
					detail && isAdmin ? (
						<DeleteConnectionButton onClick={(): void => setIsDeleteOpen(true)} />
					) : null
				}
				testId="connector-detail-drawer"
			>
				{detailQuery.isLoading && (
					<div className={styles.loadingState}>
						<Skeleton active paragraph={{ rows: 6 }} />
					</div>
				)}

				{detailQuery.isError && (
					<Callout color="danger" size="sm" icon={<CircleAlert />}>
						<Typography
							as="span"
							variant="paragraph"
							size="base"
							weight="bold"
							color="inherit"
							textOverflow="wrap"
						>
							Could not load connector details:
						</Typography>{' '}
						{
							resolveAssistantError(
								detailQuery.error,
								'Unable to fetch connector configuration.',
							).message
						}
					</Callout>
				)}

				{detail && statusBadge && (
					<div className={styles.body}>
						<div className={styles.statusHeader}>
							<div className={styles.statusMeta}>
								<Badge
									color={statusBadge.color}
									variant="outlined"
									testId="drawer-connector-status"
								>
									{statusBadge.label}
								</Badge>
								<Typography
									as="span"
									variant="label"
									size="base"
									weight="regular"
									color="tertiary"
									textOverflow="visible"
								>
									Checked {formatLastChecked(detail.lastHealthCheckAt)}
								</Typography>
							</div>
							{isAdmin && (
								<div className={styles.headerButtons}>
									<Button
										size="sm"
										variant="outlined"
										color="secondary"
										loading={isTesting}
										testId="drawer-test-button"
										onClick={(): void => {
											void handleTest();
										}}
									>
										Test
									</Button>
									<Button
										size="sm"
										variant="outlined"
										color="secondary"
										prefix={<RefreshCw size={13} />}
										loading={isRefreshing}
										testId="drawer-refresh-button"
										onClick={(): void => {
											void handleRefresh();
										}}
									>
										Refresh catalog
									</Button>
								</div>
							)}
						</div>

						{detail.status === ConnectorStatusDTO.auth_invalid && (
							<Callout
								color="danger"
								size="sm"
								icon={<CircleAlert />}
								testId="drawer-auth-invalid-callout"
							>
								<Typography
									as="span"
									variant="paragraph"
									size="base"
									weight="bold"
									color="inherit"
									textOverflow="wrap"
								>
									Authentication invalid.
								</Typography>{' '}
								The upstream MCP server rejected the stored credentials. Rotate the
								credentials below to re-enable this connector.
							</Callout>
						)}

						<ConnectionSettingsSection
							key={detail.id}
							detail={detail}
							catalogEntry={catalogEntry}
							isAdmin={isAdmin}
							isUpdating={isUpdating}
							onUpdate={runUpdate}
						/>

						<ConnectionToolPolicyList
							tools={detail.tools}
							isAdmin={isAdmin}
							isUpdating={isUpdating}
							onUpdateSinglePolicy={updateSinglePolicy}
							onBulkAction={applyBulkAction}
						/>
					</div>
				)}
			</Drawer>

			<AlertDialog
				open={isDeleteOpen}
				title={`Delete ${detail?.displayName ?? 'connector'}?`}
				color="danger"
				confirmText="Delete connection"
				cancelText="Cancel"
				testId="delete-connector-alert-dialog"
				onCancel={(): void => setIsDeleteOpen(false)}
				onConfirm={handleDelete}
			>
				This permanently destroys stored encrypted credentials and stops Noz from
				accessing its tools. Any pending tool approvals for this connector will fail
				if approved after deletion.
			</AlertDialog>
		</>
	);
}
