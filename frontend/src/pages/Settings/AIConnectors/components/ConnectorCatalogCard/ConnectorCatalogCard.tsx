import { Plus } from '@signozhq/icons';
import { Badge } from '@signozhq/ui/badge';
import { Typography } from '@signozhq/ui/typography';
import type { CatalogEntryResponseDTO } from '@signozhq/noz-client';

import ConnectorLogo from 'components/ConnectorLogo/ConnectorLogo';
import AuthZButton from 'lib/authz/components/AuthZButton/AuthZButton';
import { AIConnectorCreatePermission } from 'lib/authz/hooks/useAuthZ/permissions/ai-connector.permissions';
import styles from './ConnectorCatalogCard.module.scss';

const CREATE_CHECKS = [AIConnectorCreatePermission];

interface ConnectorCatalogCardProps {
	entry: CatalogEntryResponseDTO;
	connectedCount: number;
	onConnect: (entry: CatalogEntryResponseDTO) => void;
}

export default function ConnectorCatalogCard({
	entry,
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

				<AuthZButton
					checks={CREATE_CHECKS}
					size="sm"
					variant="solid"
					color="primary"
					prefix={<Plus size={14} />}
					testId={`connect-${entry.connectorKey}-button`}
					onClick={(): void => onConnect(entry)}
				>
					Connect
				</AuthZButton>
			</div>
		</article>
	);
}
