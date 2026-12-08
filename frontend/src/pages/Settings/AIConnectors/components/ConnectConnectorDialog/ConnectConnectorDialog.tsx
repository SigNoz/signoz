import { CircleAlert } from '@signozhq/icons';
import { Callout } from '@signozhq/ui/callout';
import { Dialog } from '@signozhq/ui/dialog';
import { Input } from '@signozhq/ui/input';
import { Select } from '@signozhq/ui/select';
import { Switch } from '@signozhq/ui/switch';
import { Typography } from '@signozhq/ui/typography';
import type {
	CatalogEntryDTO,
	ConnectionDetailDTO,
} from 'api/ai-assistant/connectors.types';

import ConnectorLogo from 'components/ConnectorLogo/ConnectorLogo';
import ConnectConnectorDialogFooter from './components/ConnectConnectorDialogFooter/ConnectConnectorDialogFooter';
import CredentialFieldsSection from 'pages/Settings/AIConnectors/components/CredentialFieldsSection/CredentialFieldsSection';
import { CONNECTOR_CREDENTIAL_DOCS } from 'pages/Settings/AIConnectors/constants';
import { useConnectConnectorForm } from './hooks/useConnectConnectorForm';
import styles from './ConnectConnectorDialog.module.scss';

interface ConnectConnectorDialogProps {
	entry: CatalogEntryDTO;
	onClose: () => void;
	onCreated: (connection: ConnectionDetailDTO) => void;
}

export default function ConnectConnectorDialog({
	entry,
	onClose,
	onCreated,
}: ConnectConnectorDialogProps): JSX.Element {
	const form = useConnectConnectorForm(entry, onCreated);
	const docsLink =
		CONNECTOR_CREDENTIAL_DOCS[entry.connectorKey]?.[form.authMode];

	return (
		<Dialog
			open
			onClose={(): void => {
				if (!form.isSubmitting) {
					onClose();
				}
			}}
			title={`Connect ${entry.displayName}`}
			titleIcon={<ConnectorLogo iconKey={entry.iconKey} size={18} />}
			width="base"
			testId="connect-connector-dialog"
			footerSuffix={
				<ConnectConnectorDialogFooter
					isSubmitting={form.isSubmitting}
					canSubmit={form.canSubmit}
					onCancel={onClose}
					onSubmit={(): void => {
						void form.submit();
					}}
				/>
			}
		>
			<div className={styles.form}>
				{form.errorMessage && (
					<Callout
						color="danger"
						size="sm"
						icon={<CircleAlert />}
						testId="connect-connector-error"
					>
						<Typography
							as="span"
							variant="paragraph"
							size="base"
							weight="bold"
							color="inherit"
							textOverflow="wrap"
						>
							Connection failed:
						</Typography>{' '}
						{form.errorMessage}
					</Callout>
				)}

				<div className={styles.fieldRow}>
					<div className={styles.field}>
						<Typography
							as="label"
							htmlFor="connector-display-name"
							variant="label"
							size="base"
							weight="medium"
							color="main"
							textOverflow="wrap"
						>
							Display name
						</Typography>
						<Input
							id="connector-display-name"
							value={form.displayName}
							placeholder={entry.displayName}
							disabled={form.isSubmitting}
							disabledTooltip="Verification in progress"
							testId="connector-display-name-input"
							onChange={(e): void => {
								form.setDisplayName(e.target.value);
							}}
						/>
					</div>

					<div className={styles.field}>
						<Typography
							as="label"
							htmlFor="connector-namespace-slug"
							variant="label"
							size="base"
							weight="medium"
							color="main"
							textOverflow="wrap"
						>
							Namespace slug (optional)
						</Typography>
						<Input
							id="connector-namespace-slug"
							value={form.namespaceSlug}
							placeholder={entry.defaultNamespaceSlug}
							disabled={form.isSubmitting}
							disabledTooltip="Verification in progress"
							testId="connector-slug-input"
							onChange={(e): void => {
								form.setNamespaceSlug(e.target.value);
							}}
						/>
						{!form.slugValid && (
							<Typography
								as="span"
								variant="paragraph"
								size="base"
								weight="regular"
								color="danger"
								textOverflow="wrap"
							>
								Use lowercase letters, digits, or single underscores (max 40 chars).
							</Typography>
						)}
					</div>
				</div>

				{form.siteItems.length > 0 && (
					<div className={styles.field}>
						<Typography
							as="label"
							htmlFor="connector-site-select"
							variant="label"
							size="base"
							weight="medium"
							color="main"
							textOverflow="wrap"
						>
							Region / site
						</Typography>
						<Select
							id="connector-site-select"
							placeholder="Select region"
							items={form.siteItems}
							value={form.providerSite}
							disabled={form.isSubmitting}
							disabledTooltip="Verification in progress"
							testId="connector-site-select"
							onChange={(next): void => {
								if (typeof next === 'string') {
									form.setProviderSite(next);
								}
							}}
						/>
					</div>
				)}

				<CredentialFieldsSection
					authRecipes={entry.authRecipes}
					docsLink={docsLink}
					selectedAuthMode={form.authMode}
					credentials={form.credentials}
					disabled={form.isSubmitting}
					idPrefix="connector-cred"
					testIdPrefix="connector-cred"
					onAuthModeChange={form.setAuthMode}
					onCredentialChange={form.setCredential}
				/>

				<Typography
					as="p"
					variant="paragraph"
					size="base"
					weight="regular"
					color="tertiary"
					textOverflow="wrap"
				>
					Credentials are encrypted at rest and verified against the upstream MCP
					server before saving.
				</Typography>

				<div className={styles.switchRow}>
					<div className={styles.switchCopy}>
						<Typography
							as="span"
							variant="label"
							size="base"
							weight="medium"
							color="main"
							textOverflow="wrap"
						>
							Expose MCP resources
						</Typography>
						<Typography
							as="span"
							variant="paragraph"
							size="base"
							weight="regular"
							color="tertiary"
							textOverflow="wrap"
						>
							Allow Noz to inspect read-only resources published by this server.
						</Typography>
					</div>
					<Switch
						color="primary"
						textPlacement="right"
						aria-label="Expose MCP resources"
						value={form.resourcesEnabled}
						disabled={form.isSubmitting}
						disabledTooltip="Verification in progress"
						testId="connector-resources-switch"
						onChange={form.setResourcesEnabled}
					/>
				</div>

				<div className={styles.field}>
					<Typography
						as="label"
						htmlFor="connector-routing-note"
						variant="label"
						size="base"
						weight="medium"
						color="main"
						textOverflow="wrap"
					>
						Routing note for Noz (optional)
					</Typography>
					<Input
						id="connector-routing-note"
						value={form.routingNote}
						placeholder="e.g., Use for legacy APM services not yet migrated to SigNoz"
						disabled={form.isSubmitting}
						disabledTooltip="Verification in progress"
						testId="connector-routing-note-input"
						onChange={(e): void => {
							form.setRoutingNote(e.target.value);
						}}
					/>
				</div>
			</div>
		</Dialog>
	);
}
