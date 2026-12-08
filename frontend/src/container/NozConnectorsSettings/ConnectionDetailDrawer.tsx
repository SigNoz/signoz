import { useState } from 'react';
import { CircleAlert, RefreshCw, Trash2 } from '@signozhq/icons';
import { AlertDialog } from '@signozhq/ui/alert-dialog';
import { Badge } from '@signozhq/ui/badge';
import { Button } from '@signozhq/ui/button';
import { Callout } from '@signozhq/ui/callout';
import { Drawer } from '@signozhq/ui/drawer';
import { Skeleton } from '@signozhq/ui/skeleton';
import { toast } from '@signozhq/ui/toast';
import {
	BulkToolPolicyActionDTO,
	ConnectorErrorCodeDTO,
	ConnectorStatusDTO,
	ConnectorToolPolicyDTO,
	type CatalogEntryDTO,
	type UpdateConnectionRequestDTO,
} from 'api/ai-assistant/connectors.types';
import { resolveAssistantError } from 'container/AIAssistant/utils/resolveAssistantError';

import ConnectionSettingsSection from './ConnectionSettingsSection';
import ConnectionToolPolicyList from './ConnectionToolPolicyList';
import {
	useConnectorConnectionDetail,
	useDeleteConnectorConnection,
	useRefreshConnectorConnection,
	useTestConnectorConnection,
	useUpdateConnectorConnection,
} from 'pages/Settings/AIConnectors/hooks/useConnectors';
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
	const detailQuery = useConnectorConnectionDetail(connectionId);
	const updateMutation = useUpdateConnectorConnection();
	const deleteMutation = useDeleteConnectorConnection();
	const testMutation = useTestConnectorConnection();
	const refreshMutation = useRefreshConnectorConnection();

	const detail = detailQuery.data;
	const catalogEntry = detail
		? catalogByKey.get(detail.connectorKey)
		: undefined;
	const [isDeleteOpen, setIsDeleteOpen] = useState(false);

	const runUpdate = async (
		body: UpdateConnectionRequestDTO,
		successMessage: string,
	): Promise<boolean> => {
		if (!detail) {
			return false;
		}
		try {
			await updateMutation.mutateAsync({
				connectionId: detail.id,
				body,
				configGeneration: detail.configGeneration,
			});
			toast.success(successMessage);
			return true;
		} catch (err) {
			const resolved = resolveAssistantError(err, 'Failed to update connector.');
			toast.danger(resolved.message, { action: { label: 'Dismiss' } });
			if (resolved.code === ConnectorErrorCodeDTO.connector_generation_conflict) {
				void detailQuery.refetch();
			}
			return false;
		}
	};

	const handleTest = async (): Promise<void> => {
		if (!detail) {
			return;
		}
		try {
			const res = await testMutation.mutateAsync({ connectionId: detail.id });
			if (res.ok) {
				toast.success(
					`Connection healthy (${res.toolCount} tools, ${res.resourceCount} resources)`,
				);
			} else {
				toast.danger(res.message || 'Connection test failed.', {
					action: { label: 'Dismiss' },
				});
			}
		} catch (err) {
			toast.danger(
				resolveAssistantError(err, 'Failed to test connection.').message,
				{ action: { label: 'Dismiss' } },
			);
		}
	};

	const handleRefresh = async (): Promise<void> => {
		if (!detail) {
			return;
		}
		try {
			const res = await refreshMutation.mutateAsync(detail.id);
			const demotedSuffix =
				res.demotedTools.length > 0
					? ` · ${res.demotedTools.length} modified tools demoted to Ask`
					: '';
			toast.success(`Catalog refreshed (${res.toolCount} tools${demotedSuffix})`);
		} catch (err) {
			toast.danger(
				resolveAssistantError(err, 'Failed to refresh connector catalog.').message,
				{ action: { label: 'Dismiss' } },
			);
		}
	};

	const handleDelete = async (): Promise<void> => {
		if (!detail) {
			return;
		}
		try {
			await deleteMutation.mutateAsync({
				connectionId: detail.id,
				configGeneration: detail.configGeneration,
			});
			toast.success(`${detail.displayName} deleted`);
			setIsDeleteOpen(false);
			onClose();
		} catch (err) {
			const resolved = resolveAssistantError(err, 'Failed to delete connector.');
			toast.danger(resolved.message, { action: { label: 'Dismiss' } });
			if (resolved.code === ConnectorErrorCodeDTO.connector_generation_conflict) {
				void detailQuery.refetch();
			}
		}
	};

	const statusBadge = detail ? getStatusBadgeConfig(detail.status) : null;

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
				width="wide"
				testId="connector-detail-drawer"
			>
				{detailQuery.isLoading && (
					<div className={styles.loadingState}>
						<Skeleton active paragraph={{ rows: 6 }} />
					</div>
				)}

				{detailQuery.isError && (
					<Callout color="danger" size="sm" icon={<CircleAlert />}>
						<strong>Could not load connector details:</strong>{' '}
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
								<span className={styles.metaText}>
									Checked {formatLastChecked(detail.lastHealthCheckAt)}
								</span>
							</div>
							{isAdmin && (
								<div className={styles.headerButtons}>
									<Button
										size="sm"
										variant="outlined"
										color="secondary"
										loading={testMutation.isLoading}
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
										loading={refreshMutation.isLoading}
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
								<strong>Authentication invalid.</strong> The upstream MCP server
								rejected the stored credentials. Rotate the credentials below to
								re-enable this connector.
							</Callout>
						)}

						<ConnectionSettingsSection
							detail={detail}
							catalogEntry={catalogEntry}
							isAdmin={isAdmin}
							isUpdating={updateMutation.isLoading}
							onUpdate={runUpdate}
						/>

						<ConnectionToolPolicyList
							tools={detail.tools}
							autoToolCount={detail.autoToolCount}
							softAutoToolsWarning={detail.softAutoToolsWarning}
							isAdmin={isAdmin}
							isUpdating={updateMutation.isLoading}
							onUpdateSinglePolicy={(
								toolName: string,
								policy: ConnectorToolPolicyDTO,
							): void => {
								void runUpdate(
									{ toolPolicies: { [toolName]: policy } },
									`Updated ${toolName} to ${policy}`,
								);
							}}
							onBulkAction={(action: BulkToolPolicyActionDTO): void => {
								void runUpdate(
									{ bulkToolPolicy: action },
									'Tool approval policies updated',
								);
							}}
						/>

						{isAdmin && (
							<section className={styles.dangerZone}>
								<div className={styles.dangerCopy}>
									<span className={styles.dangerTitle}>Delete connection</span>
									<span className={styles.metaText}>
										Permanently shreds encrypted credentials and removes this connector
										from Noz.
									</span>
								</div>
								<Button
									size="sm"
									variant="solid"
									color="danger"
									prefix={<Trash2 size={13} />}
									testId="drawer-delete-button"
									onClick={(): void => setIsDeleteOpen(true)}
								>
									Delete
								</Button>
							</section>
						)}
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
