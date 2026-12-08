import {
	CircleAlert,
	RefreshCw,
	SlidersHorizontal,
	Wrench,
} from '@signozhq/icons';
import { Badge } from '@signozhq/ui/badge';
import { Button } from '@signozhq/ui/button';
import { Callout } from '@signozhq/ui/callout';
import {
	ConnectorStatusDTO,
	type CatalogEntryDTO,
	type ConnectionSummaryDTO,
} from 'api/ai-assistant/connectors.types';

import ConnectorLogo from 'components/ConnectorLogo/ConnectorLogo';
import {
	formatLastChecked,
	getSiteLabel,
	getStatusBadgeConfig,
} from 'pages/Settings/AIConnectors/utils';
import styles from './ConnectionRowCard.module.scss';

interface ConnectionRowCardProps {
	connection: ConnectionSummaryDTO;
	catalogEntry?: CatalogEntryDTO;
	isAdmin: boolean;
	isTesting: boolean;
	isRefreshing: boolean;
	onManage: (connectionId: string) => void;
	onTest: (connectionId: string) => void;
	onRefresh: (connectionId: string) => void;
}

export default function ConnectionRowCard({
	connection,
	catalogEntry,
	isAdmin,
	isTesting,
	isRefreshing,
	onManage,
	onTest,
	onRefresh,
}: ConnectionRowCardProps): JSX.Element {
	const statusBadge = getStatusBadgeConfig(connection.status);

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
							<h3 className={styles.title}>{connection.displayName}</h3>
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
							<span className={styles.namespace}>
								mcp__{connection.namespaceSlug}__*
							</span>
							<span className={styles.separator}>·</span>
							<span>{getSiteLabel(catalogEntry, connection.providerSite)}</span>
							<span className={styles.separator}>·</span>
							<span>Checked {formatLastChecked(connection.lastHealthCheckAt)}</span>
						</div>
					</div>
				</div>

				<div className={styles.actions}>
					{isAdmin && (
						<>
							<Button
								size="sm"
								variant="outlined"
								color="secondary"
								loading={isTesting}
								testId={`connector-test-button-${connection.id}`}
								onClick={(): void => onTest(connection.id)}
							>
								Test
							</Button>
							<Button
								size="sm"
								variant="outlined"
								color="secondary"
								prefix={<RefreshCw size={13} />}
								loading={isRefreshing}
								testId={`connector-refresh-button-${connection.id}`}
								onClick={(): void => onRefresh(connection.id)}
							>
								Refresh
							</Button>
						</>
					)}
					<Button
						size="sm"
						variant="solid"
						color="secondary"
						prefix={<SlidersHorizontal size={13} />}
						testId={`connector-manage-button-${connection.id}`}
						onClick={(): void => onManage(connection.id)}
					>
						{isAdmin ? 'Configure' : 'View'}
					</Button>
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
					<strong>Credentials rejected by upstream server.</strong> Open Configure to
					rotate API credentials and restore tool access for Noz.
				</Callout>
			)}
		</article>
	);
}
