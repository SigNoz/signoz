import { useMemo } from 'react';
import {
	CircleAlert,
	RefreshCw,
	SlidersHorizontal,
	Wrench,
} from '@signozhq/icons';
import { Badge } from '@signozhq/ui/badge';
import { Callout } from '@signozhq/ui/callout';
import { Typography } from '@signozhq/ui/typography';
import {
	type CatalogEntryResponseDTO,
	type ConnectionSummaryResponseDTO,
	ConnectorStatusDTO,
} from '@signozhq/noz-client';

import ConnectorLogo from 'components/ConnectorLogo/ConnectorLogo';
import AuthZButton from 'lib/authz/components/AuthZButton/AuthZButton';
import {
	buildAIConnectorReadPermission,
	buildAIConnectorUpdatePermission,
} from 'lib/authz/hooks/useAuthZ/permissions/ai-connector.permissions';
import { useAuthZ } from 'lib/authz/hooks/useAuthZ/useAuthZ';
import {
	formatLastChecked,
	getSiteLabel,
	getStatusBadgeConfig,
} from 'pages/Settings/AIConnectors/utils';
import styles from './ConnectionRowCard.module.scss';

interface ConnectionRowCardProps {
	connection: ConnectionSummaryResponseDTO;
	catalogEntry?: CatalogEntryResponseDTO;
	isTesting: boolean;
	isRefreshing: boolean;
	onManage: (connectionId: string) => void;
	onTest: (connectionId: string) => void;
	onRefresh: (connectionId: string) => void;
}

export default function ConnectionRowCard({
	connection,
	catalogEntry,
	isTesting,
	isRefreshing,
	onManage,
	onTest,
	onRefresh,
}: ConnectionRowCardProps): JSX.Element {
	const statusBadge = getStatusBadgeConfig(connection.status);
	const readChecks = useMemo(
		() => [buildAIConnectorReadPermission(connection.id)],
		[connection.id],
	);
	const updateChecks = useMemo(
		() => [buildAIConnectorUpdatePermission(connection.id)],
		[connection.id],
	);
	const { allowed: canUpdate } = useAuthZ(updateChecks);

	return (
		<article
			className={styles.card}
			data-testid={`connector-row-${connection.id}`}
		>
			<div className={styles.topRow}>
				<div className={styles.identity}>
					<div className={styles.logoFrame}>
						<ConnectorLogo iconKey={connection.iconKey} size={20} />
					</div>
					<div className={styles.titleBlock}>
						<div className={styles.titleLine}>
							<Typography
								as="h3"
								variant="label"
								size="medium"
								weight="medium"
								color="main"
								textOverflow="wrap"
							>
								{connection.displayName}
							</Typography>
							<Badge
								color={statusBadge.color}
								variant="outlined"
								testId={`connector-status-${connection.id}`}
							>
								{statusBadge.label}
							</Badge>
							{!connection.enabled && (
								<Badge color="secondary" variant="outlined">
									Disabled
								</Badge>
							)}
						</div>
						<div className={styles.subLine}>
							<Typography
								as="span"
								variant="code"
								size="base"
								weight="regular"
								color="secondary"
								textOverflow="visible"
							>
								mcp__{connection.namespaceSlug}__*
							</Typography>
							<Typography
								as="span"
								variant="label"
								size="base"
								weight="regular"
								color="tertiary"
								textOverflow="visible"
							>
								·
							</Typography>
							<Typography
								as="span"
								variant="label"
								size="base"
								weight="regular"
								color="tertiary"
								textOverflow="visible"
							>
								{getSiteLabel(catalogEntry, connection.providerSite)}
							</Typography>
							<Typography
								as="span"
								variant="label"
								size="base"
								weight="regular"
								color="tertiary"
								textOverflow="visible"
							>
								·
							</Typography>
							<Typography
								as="span"
								variant="label"
								size="base"
								weight="regular"
								color="tertiary"
								textOverflow="visible"
							>
								Checked {formatLastChecked(connection.lastHealthCheckAt)}
							</Typography>
						</div>
					</div>
				</div>

				<div className={styles.actions}>
					<AuthZButton
						checks={updateChecks}
						size="sm"
						variant="outlined"
						color="secondary"
						loading={isTesting}
						testId={`connector-test-button-${connection.id}`}
						onClick={(): void => onTest(connection.id)}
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
						testId={`connector-refresh-button-${connection.id}`}
						onClick={(): void => onRefresh(connection.id)}
					>
						Refresh
					</AuthZButton>
					<AuthZButton
						checks={readChecks}
						size="sm"
						variant="solid"
						color="secondary"
						prefix={<SlidersHorizontal size={13} />}
						testId={`connector-manage-button-${connection.id}`}
						onClick={(): void => onManage(connection.id)}
					>
						{canUpdate ? 'Configure' : 'View'}
					</AuthZButton>
				</div>
			</div>

			<div className={styles.statsRow}>
				<Badge color="secondary" variant="outlined" prefix={<Wrench size={11} />}>
					{connection.autoToolCount} auto / {connection.toolCount} tools
				</Badge>
				<Badge color="secondary" variant="outlined">
					{`${connection.resourceCount} resources ${
						connection.resourcesEnabled ? '(enabled)' : '(disabled)'
					}`}
				</Badge>
				{connection.softAutoToolsWarning && (
					<Badge
						color="warning"
						variant="outlined"
						testId={`connector-soft-warning-${connection.id}`}
					>
						&gt;16 auto tools enabled
					</Badge>
				)}
			</div>

			{connection.status === ConnectorStatusDTO.auth_invalid && (
				<Callout
					color="danger"
					size="sm"
					icon={<CircleAlert />}
					testId={`connector-auth-invalid-${connection.id}`}
				>
					<Typography
						as="span"
						variant="paragraph"
						size="base"
						weight="bold"
						color="inherit"
						textOverflow="wrap"
					>
						Credentials rejected by upstream server.
					</Typography>{' '}
					{canUpdate
						? 'Open Configure to rotate API credentials and restore tool access for Noz.'
						: 'Ask someone who can update this connector to rotate its credentials.'}
				</Callout>
			)}
		</article>
	);
}
