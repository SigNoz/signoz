import { Plus } from '@signozhq/icons';
import { Badge } from '@signozhq/ui/badge';
import { Button } from '@signozhq/ui/button';
import type { CatalogEntryDTO } from 'api/ai-assistant/connectors.types';

import ConnectorLogo from 'components/ConnectorLogo/ConnectorLogo';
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
						<h3 className={styles.title}>{entry.displayName}</h3>
						<span className={styles.slugHint}>
							mcp__{entry.defaultNamespaceSlug}__*
						</span>
					</div>
				</div>
				{connectedCount > 0 && (
					<Badge color="success" variant="outlined">
						{connectedCount} connected
					</Badge>
				)}
			</div>

			<p className={styles.description}>{entry.description}</p>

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
						onClick={(): void => onConnect(entry)}
					>
						Connect
					</Button>
				)}
			</div>
		</article>
	);
}
