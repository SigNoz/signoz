import { useCallback, useMemo, useState } from 'react';
import { CircleAlert, RefreshCw } from '@signozhq/icons';
import { AlertDialog } from '@signozhq/ui/alert-dialog';
import { Badge } from '@signozhq/ui/badge';
import { Callout } from '@signozhq/ui/callout';
import { Drawer } from '@signozhq/ui/drawer';
import { Skeleton } from '@signozhq/ui/skeleton';
import { Typography } from '@signozhq/ui/typography';
import {
	BulkToolPolicyActionDTO,
	type CatalogEntryResponseDTO,
	ConnectorStatusDTO,
	ConnectorToolPolicyDTO,
} from '@signozhq/noz-client';
import { resolveAssistantError } from 'container/AIAssistant/utils/resolveAssistantError';
import AuthZButton from 'lib/authz/components/AuthZButton/AuthZButton';
import PermissionDeniedCallout from 'lib/authz/components/PermissionDeniedCallout/PermissionDeniedCallout';
import {
	buildAIConnectorReadPermission,
	buildAIConnectorUpdatePermission,
} from 'lib/authz/hooks/useAuthZ/permissions/ai-connector.permissions';
import { useAuthZ } from 'lib/authz/hooks/useAuthZ/useAuthZ';

import DeleteConnectionButton from './components/DeleteConnectionButton/DeleteConnectionButton';
import ConnectionSettingsSection from './components/ConnectionSettingsSection/ConnectionSettingsSection';
import ConnectionToolPolicyList from './components/ConnectionToolPolicyList/ConnectionToolPolicyList';
import { useConnectionDetailActions } from './hooks/useConnectionDetailActions';
import {
	formatLastChecked,
	getSiteLabel,
	getStatusBadgeConfig,
} from 'pages/Settings/AIConnectors/utils';
import styles from './ConnectionDetailDrawer.module.scss';

interface ConnectionDetailDrawerProps {
	connectionId: string | null;
	catalogByKey: Map<string, CatalogEntryResponseDTO>;
	onClose: () => void;
}

export default function ConnectionDetailDrawer({
	connectionId,
	catalogByKey,
	onClose,
}: ConnectionDetailDrawerProps): JSX.Element {
	const [isDeleteOpen, setIsDeleteOpen] = useState(false);
	const readChecks = useMemo(
		() => (connectionId ? [buildAIConnectorReadPermission(connectionId)] : []),
		[connectionId],
	);
	const { isLoading: isReadLoading, deniedPermissions: deniedRead } =
		useAuthZ(readChecks);
	const isReadDenied = deniedRead.length > 0;
	const updateChecks = useMemo(
		() => (connectionId ? [buildAIConnectorUpdatePermission(connectionId)] : []),
		[connectionId],
	);
	const { allowed: canUpdate } = useAuthZ(updateChecks);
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
	} = useConnectionDetailActions(
		isReadLoading || isReadDenied ? null : connectionId,
		(): void => {
			setIsDeleteOpen(false);
			onClose();
		},
	);
	const catalogEntry = detail
		? catalogByKey.get(detail.connectorKey)
		: undefined;

	const statusBadge = detail ? getStatusBadgeConfig(detail.status) : null;

	const updateSinglePolicy = useCallback(
		(toolName: string, policy: ConnectorToolPolicyDTO): void => {
			void runUpdate(
				{ toolPolicies: { [toolName]: policy } },
				`Updated ${toolName} to ${policy}`,
			);
		},
		[runUpdate],
	);

	const applyBulkAction = useCallback(
		(action: BulkToolPolicyActionDTO): void => {
			void runUpdate({ bulkToolPolicy: action }, 'Tool approval policies updated');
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
					detail ? (
						<DeleteConnectionButton
							connectionId={detail.id}
							onClick={(): void => setIsDeleteOpen(true)}
						/>
					) : null
				}
				testId="connector-detail-drawer"
			>
				{isReadDenied && <PermissionDeniedCallout deniedPermissions={deniedRead} />}

				{(isReadLoading || detailQuery.isLoading) && (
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
							<div className={styles.headerButtons}>
								<AuthZButton
									checks={updateChecks}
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
								</AuthZButton>
								<AuthZButton
									checks={updateChecks}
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
								</AuthZButton>
							</div>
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
								The upstream MCP server rejected the stored credentials.{' '}
								{canUpdate
									? 'Rotate the credentials below to re-enable this connector.'
									: 'Ask someone who can update this connector to rotate its credentials.'}
							</Callout>
						)}

						<ConnectionSettingsSection
							key={detail.id}
							detail={detail}
							catalogEntry={catalogEntry}
							isUpdating={isUpdating}
							onUpdate={runUpdate}
						/>

						<ConnectionToolPolicyList
							tools={detail.tools ?? []}
							connectionId={detail.id}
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
