import { Plus } from '@signozhq/icons';
import { Badge } from '@signozhq/ui/badge';
import { Button } from '@signozhq/ui/button';
import { Typography } from '@signozhq/ui/typography';
import type { CatalogEntryDTO } from 'api/ai-assistant/connectors.types';
import logEvent from 'api/common/logEvent';

import ConnectorLogo from 'components/ConnectorLogo/ConnectorLogo';
import { AIConnectorEvents } from 'pages/Settings/AIConnectors/events';
import styles from './ConnectorCatalogCard.module.scss';

interface ConnectorCatalogCardProps {
	entry: CatalogEntryDTO;
	isAdmin: boolean;
	connectedCount: number;
	onConnect: (entry: CatalogEntryDTO) => void;
}

export default function ConnectorCatalogCard({
	entry,
	isAdmin,
	connectedCount,
	onConnect,
}: ConnectorCatalogCardProps): JSX.Element {
	const handleConnectClick = (): void => {
		void logEvent(AIConnectorEvents.ConnectDialogOpened, {
			connectorKey: entry.connectorKey,
			connectedCount,
		});
		onConnect(entry);
	};

	return (
		<article
			className={styles.card}
			data-testid={`connector-catalog-card-${entry.connectorKey}`}
		>
			<div className={styles.header}>
				<div className={styles.identity}>
					<div className={styles.logoFrame}>
						<ConnectorLogo iconKey={entry.iconKey} size={28} />
					</div>
					<div className={styles.titleBlock}>
						<Typography
							as="h3"
							variant="label"
							size="medium"
							weight="medium"
							color="main"
							textOverflow="wrap"
						>
							{entry.displayName}
						</Typography>
						<Typography
							as="span"
							variant="code"
							size="base"
							weight="regular"
							color="tertiary"
							textOverflow="visible"
						>
							mcp__{entry.defaultNamespaceSlug}__*
						</Typography>
					</div>
				</div>
				{connectedCount > 0 && (
					<Badge color="success" variant="outlined">
						{connectedCount} connected
					</Badge>
				)}
			</div>

			<Typography
				as="p"
				variant="paragraph"
				size="base"
				weight="regular"
				color="secondary"
				textOverflow="wrap"
			>
				{entry.description}
			</Typography>

			<div className={styles.footer}>
				<div className={styles.meta}>
					<Badge color="secondary" variant="outlined">
						{entry.sites.length} regions
					</Badge>
					<Badge color="secondary" variant="outlined">
						{`${entry.authRecipes.length} ${
							entry.authRecipes.length === 1 ? 'auth mode' : 'auth modes'
						}`}
					</Badge>
				</div>

				{isAdmin && (
					<Button
						size="sm"
						variant="solid"
						color="primary"
						prefix={<Plus size={14} />}
						testId={`connect-${entry.connectorKey}-button`}
						onClick={handleConnectClick}
					>
						Connect
					</Button>
				)}
			</div>
		</article>
	);
}
